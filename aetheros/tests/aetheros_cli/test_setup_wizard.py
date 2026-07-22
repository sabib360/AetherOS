"""
Comprehensive unit tests for aetheros_cli/setup_wizard.py.

Covers:
- SetupCheckpoint save/load/delete/completed/skipped/mark_editing
- SetupStep base class behavior and validation
- All step implementations (Language, Timezone, UserName, Workspace, Review, Finish, etc.)
- UI helpers (_render_progress, _render_nav, _icon)
- AdvancedSetupWizard navigation, skip, save, cancel, resume, edit-any-section
- Entry point functions (run_advanced_setup_wizard, backup_config)
"""

from __future__ import annotations

import json
import os
from datetime import datetime
from io import StringIO
from pathlib import Path
from unittest.mock import MagicMock, PropertyMock, patch

import pytest
from rich.console import Console

from aetheros_cli.setup_wizard import (
    _ICONS,
    _icon,
    _render_nav,
    _render_progress,
    _render_success_bar,
    _STEP_REGISTRY,
    AdvancedSetupWizard,
    AIProviderStep,
    AgentSettingsStep,
    FinishStep,
    GitHubStep,
    GmailStep,
    LanguageStep,
    MemoryStep,
    MessagingStep,
    ReviewStep,
    SetupCheckpoint,
    SetupStep,
    TerminalBackendStep,
    TimezoneStep,
    ToolsStep,
    UserNameStep,
    VoiceStep,
    WorkspaceStep,
    backup_config,
)


# =============================================================================
# Rich text rendering helper (Rich objects don't have __str__)
# =============================================================================


def _rich_text(renderable) -> str:
    """Render a Rich renderable to plain text for assertions."""
    console = Console(file=StringIO(), force_terminal=False, width=200)
    console.print(renderable)
    return console.file.getvalue()


# =============================================================================
# SetupCheckpoint Tests
# =============================================================================


class TestSetupCheckpoint:
    """Test the checkpoint system for crash recovery and resume."""

    def test_default_state(self):
        """Checkpoint starts with empty state."""
        cp = SetupCheckpoint()
        assert cp.current_step == 0
        assert cp.state["completed_steps"] == []
        assert cp.state["skipped_steps"] == []
        assert cp.state["version"] == 2

    def test_load_from_state_dict(self):
        """Load checkpoint from pre-existing state dict."""
        state = {
            "version": 2,
            "current_step": 5,
            "completed_steps": ["language", "timezone", "user_name"],
            "skipped_steps": ["ai_provider"],
            "step_data": {"language": "en"},
            "last_updated": "2026-01-01T00:00:00",
        }
        cp = SetupCheckpoint(state)
        assert cp.current_step == 5
        assert cp.is_completed("language")
        assert cp.is_completed("timezone")
        assert cp.is_skipped("ai_provider")
        assert not cp.is_skipped("language")

    def test_save_and_load(self, tmp_path, monkeypatch):
        """Save to disk and load back."""
        monkeypatch.setenv("AETHEROS_HOME", str(tmp_path))
        cp = SetupCheckpoint()
        cp.save(current_step=3, completed=["language", "timezone"])

        loaded = SetupCheckpoint.load()
        assert loaded is not None
        assert loaded.current_step == 3
        assert loaded.is_completed("language")
        assert loaded.is_completed("timezone")
        assert not loaded.is_completed("user_name")

    def test_save_with_skipped(self, tmp_path, monkeypatch):
        """Save with skipped steps."""
        monkeypatch.setenv("AETHEROS_HOME", str(tmp_path))
        cp = SetupCheckpoint()
        cp.save(
            current_step=2,
            completed=["language"],
            skipped=["ai_provider"],
            step_data={"language": "en"},
        )

        loaded = SetupCheckpoint.load()
        assert loaded is not None
        assert loaded.is_completed("language")
        assert loaded.is_skipped("ai_provider")

    def test_delete(self, tmp_path, monkeypatch):
        """Delete checkpoint file from disk."""
        monkeypatch.setenv("AETHEROS_HOME", str(tmp_path))
        cp = SetupCheckpoint()
        cp.save(current_step=1, completed=[])

        assert SetupCheckpoint.load() is not None
        cp.delete()
        assert SetupCheckpoint.load() is None

    def test_delete_nonexistent_not_crash(self):
        """Deleting a non-existent checkpoint does not raise."""
        cp = SetupCheckpoint()
        cp.delete()  # should not raise

    def test_load_missing_returns_none(self, tmp_path, monkeypatch):
        """Load returns None when no checkpoint file exists."""
        monkeypatch.setenv("AETHEROS_HOME", str(tmp_path))
        assert SetupCheckpoint.load() is None

    def test_load_corrupted_returns_none(self, tmp_path, monkeypatch):
        """Load returns None for corrupt JSON."""
        monkeypatch.setenv("AETHEROS_HOME", str(tmp_path))
        checkpoint_path = tmp_path / "setup_checkpoint.json"
        checkpoint_path.write_text("not valid json", encoding="utf-8")
        assert SetupCheckpoint.load() is None

    def test_mark_editing(self, tmp_path, monkeypatch):
        """mark_editing removes a step from completed list."""
        monkeypatch.setenv("AETHEROS_HOME", str(tmp_path))
        cp = SetupCheckpoint()
        cp.save(current_step=5, completed=["language", "timezone", "user_name"])
        cp.mark_editing("timezone")
        assert not cp.is_completed("timezone")
        assert cp.is_completed("language")
        assert cp.is_completed("user_name")

    def test_mark_editing_not_completed(self, tmp_path, monkeypatch):
        """mark_editing on a not-yet-completed step is a no-op."""
        monkeypatch.setenv("AETHEROS_HOME", str(tmp_path))
        cp = SetupCheckpoint()
        cp.save(current_step=3, completed=["language"])
        cp.mark_editing("gmail")  # never completed
        assert not cp.is_completed("gmail")
        assert cp.is_completed("language")

    def test_save_updates_last_updated(self, tmp_path, monkeypatch):
        """Save sets last_updated timestamp."""
        monkeypatch.setenv("AETHEROS_HOME", str(tmp_path))
        cp = SetupCheckpoint()
        assert cp.state["last_updated"] is None
        cp.save(current_step=1, completed=[])
        assert cp.state["last_updated"] is not None

    def test_save_merges_step_data(self, tmp_path, monkeypatch):
        """Step data is merged across saves."""
        monkeypatch.setenv("AETHEROS_HOME", str(tmp_path))
        cp = SetupCheckpoint()
        cp.save(current_step=1, completed=["language"], step_data={"language": "en"})
        cp.save(
            current_step=2, completed=["language", "timezone"], step_data={"timezone": "UTC"}
        )
        loaded = SetupCheckpoint.load()
        assert loaded.state["step_data"]["language"] == "en"
        assert loaded.state["step_data"]["timezone"] == "UTC"


# =============================================================================
# SetupStep Base Class Tests
# =============================================================================


class TestSetupStepBase:
    """Test the base SetupStep class."""

    def test_render_raises_not_implemented(self):
        """Base SetupStep.render() raises NotImplementedError."""
        wizard = MagicMock()
        step = SetupStep(wizard)
        with pytest.raises(NotImplementedError):
            step.render()

    def test_handle_action_returns_none(self):
        """Default handle_action returns None."""
        wizard = MagicMock()
        step = SetupStep(wizard)
        assert step.handle_action("up") is None
        assert step.handle_action("down") is None
        assert step.handle_action("confirm") is None

    def test_validate_defaults_false(self):
        """Default validate returns False."""
        wizard = MagicMock()
        step = SetupStep(wizard)
        assert not step.validate()

    def test_on_enter_is_noop(self):
        """on_enter does not raise."""
        wizard = MagicMock()
        step = SetupStep(wizard)
        step.on_enter()  # should not raise

    def test_on_exit_returns_none(self):
        """on_exit returns None by default."""
        wizard = MagicMock()
        step = SetupStep(wizard)
        assert step.on_exit() is None

    def test_save_to_config_is_noop(self):
        """save_to_config does not raise."""
        wizard = MagicMock()
        step = SetupStep(wizard)
        step.save_to_config()  # should not raise

    def test_on_skip_returns_none(self):
        """on_skip returns None by default."""
        wizard = MagicMock()
        step = SetupStep(wizard)
        assert step.on_skip() is None

    def test_config_delegates_to_wizard(self):
        """Config property returns wizard.config."""
        wizard = MagicMock()
        wizard.config = {"key": "value"}
        step = SetupStep(wizard)
        assert step.config == {"key": "value"}

    def test_icon_from_name(self):
        """Icon property returns icon for the step name."""
        wizard = MagicMock()
        step = SetupStep(wizard)
        step.name = "language"
        assert step.icon is not None
        assert isinstance(step.icon, str)

    def test_icon_fallback(self):
        """Icon property returns ◇ for unknown names."""
        wizard = MagicMock()
        step = SetupStep(wizard)
        step.name = "nonexistent"
        assert step.icon == "◇"

    def test_field_index_and_count_defaults(self):
        """Field navigation attributes exist by default."""
        wizard = MagicMock()
        step = SetupStep(wizard)
        assert step._field_index == 0
        assert step._field_count == 1

    def test_required_flag_defaults_to_false(self):
        """required flag is False by default on base class."""
        wizard = MagicMock()
        step = SetupStep(wizard)
        assert not step.required


# =============================================================================
# Step Implementation Tests
# =============================================================================


class TestLanguageStep:
    """Test the Language selection step."""

    def test_initial_state(self):
        """LanguageStep starts with first language selected."""
        wizard = MagicMock()
        step = LanguageStep(wizard)
        assert step._selected == 0
        assert step._search == ""

    def test_handle_action_up(self):
        """Up arrow moves selection up."""
        wizard = MagicMock()
        step = LanguageStep(wizard)
        step._selected = 5
        step.handle_action("up")
        assert step._selected == 4

    def test_handle_action_down(self):
        """Down arrow moves selection down."""
        wizard = MagicMock()
        step = LanguageStep(wizard)
        step._selected = 0
        step.handle_action("down")
        assert step._selected == 1

    def test_handle_action_confirm_sets_valid(self):
        """Confirm action validates the step."""
        wizard = MagicMock()
        step = LanguageStep(wizard)
        step._selected = 2  # French
        step.handle_action("confirm")
        assert step._valid
        assert step._data.get("language") == "fr"
        assert step._data.get("language_name") == "Français"
        assert step._done_message is not None

    def test_save_to_config(self):
        """Save persists selected language to config."""
        wizard = MagicMock()
        wizard.config = {}
        step = LanguageStep(wizard)
        step._data = {"language": "fr", "language_name": "Français"}
        step.save_to_config()
        assert wizard.config.get("language") == "fr"

    def test_filter_languages(self):
        """Typing filters the language list."""
        wizard = MagicMock()
        step = LanguageStep(wizard)
        step._search = "eng"
        filtered = step._get_filtered()
        assert any("eng" in name.lower() for _, name in filtered)

    def test_filter_empty_returns_all(self):
        """Empty filter returns all languages."""
        wizard = MagicMock()
        step = LanguageStep(wizard)
        step._search = ""
        filtered = step._get_filtered()
        assert len(filtered) > 20

    def test_required_by_default(self):
        """Language is a required step."""
        wizard = MagicMock()
        step = LanguageStep(wizard)
        assert step.required


class TestTimezoneStep:
    """Test the Timezone selection step."""

    def test_initial_state(self):
        """TimezoneStep starts with first timezone."""
        wizard = MagicMock()
        step = TimezoneStep(wizard)
        assert step._selected == 0
        assert step._filter == ""

    def test_handle_action_confirm_sets_valid(self):
        """Confirm action validates the step."""
        wizard = MagicMock()
        step = TimezoneStep(wizard)
        step._filtered = ["UTC", "America/New_York", "Europe/London"]
        step._selected = 1
        step.handle_action("confirm")
        assert step._valid
        assert step._data.get("timezone") == "America/New_York"

    def test_save_to_config(self):
        """Save persists selected timezone."""
        wizard = MagicMock()
        wizard.config = {}
        step = TimezoneStep(wizard)
        step._data = {"timezone": "America/New_York"}
        step.save_to_config()
        assert wizard.config.get("timezone") == "America/New_York"

    def test_filter_timezones(self):
        """Filter narrows the timezone list."""
        wizard = MagicMock()
        step = TimezoneStep(wizard)
        step._filter = "urope"
        filtered = step._get_filtered()
        assert any("urope" in tz.lower() for tz in filtered)

    def test_required_by_default(self):
        """Timezone is a required step."""
        wizard = MagicMock()
        step = TimezoneStep(wizard)
        assert step.required


class TestUserNameStep:
    """Test the User Name step."""

    def test_initial_state(self):
        """UserNameStep starts with empty name."""
        wizard = MagicMock()
        step = UserNameStep(wizard)
        assert step._name == ""

    def test_set_input(self):
        """set_input updates the name."""
        wizard = MagicMock()
        step = UserNameStep(wizard)
        step.set_input("Alice")
        assert step._name == "Alice"

    def test_handle_action_confirm_validates(self):
        """Confirm with non-empty name validates."""
        wizard = MagicMock()
        step = UserNameStep(wizard)
        step._name = "Bob"
        step.handle_action("confirm")
        assert step._valid
        assert step._data.get("user_name") == "Bob"

    def test_handle_action_confirm_empty_rejected(self):
        """Confirm with empty name does NOT validate."""
        wizard = MagicMock()
        step = UserNameStep(wizard)
        step._name = ""
        step.handle_action("confirm")
        assert not step._valid

    def test_save_to_config(self):
        """Save persists user name."""
        wizard = MagicMock()
        wizard.config = {}
        step = UserNameStep(wizard)
        step._data = {"user_name": "Charlie"}
        step.save_to_config()
        assert wizard.config.get("user_name") == "Charlie"

    def test_required_by_default(self):
        """User Name is a required step."""
        wizard = MagicMock()
        step = UserNameStep(wizard)
        assert step.required


class TestWorkspaceStep:
    """Test the Workspace step."""

    def test_initial_state(self):
        """WorkspaceStep starts with default home path."""
        wizard = MagicMock()
        step = WorkspaceStep(wizard)
        assert "aetheros-workspace" in step._path

    def test_set_input(self):
        """set_input updates the path."""
        wizard = MagicMock()
        step = WorkspaceStep(wizard)
        step.set_input("/custom/path")
        assert step._path == "/custom/path"

    def test_handle_action_confirm_validates(self):
        """Confirm with valid path validates."""
        wizard = MagicMock()
        step = WorkspaceStep(wizard)
        step._path = "/tmp"
        step.handle_action("confirm")
        assert step._valid

    def test_handle_action_confirm_empty_rejected(self):
        """Confirm with empty path does NOT validate."""
        wizard = MagicMock()
        step = WorkspaceStep(wizard)
        step._path = ""
        step.handle_action("confirm")
        assert not step._valid

    def test_save_to_config(self):
        """Save persists workspace and terminal.cwd."""
        wizard = MagicMock()
        wizard.config = {"terminal": {}}
        step = WorkspaceStep(wizard)
        step._data = {"workspace": "/home/user/projects"}
        step.save_to_config()
        assert wizard.config.get("workspace") == "/home/user/projects"
        assert wizard.config["terminal"].get("cwd") == "/home/user/projects"

    def test_required_by_default(self):
        """Workspace is a required step."""
        wizard = MagicMock()
        step = WorkspaceStep(wizard)
        assert step.required


class TestAIProviderStep:
    """Test the AI Provider step."""

    def test_initial_skipped_false(self):
        """AIProviderStep starts with skipped=False."""
        wizard = MagicMock()
        step = AIProviderStep(wizard)
        assert not step._skipped

    def test_handle_action_skip(self):
        """Skip action marks skipped and validates."""
        wizard = MagicMock()
        step = AIProviderStep(wizard)
        step.handle_action("skip")
        assert step._skipped
        assert step._valid

    def test_handle_action_confirm(self):
        """Confirm action validates."""
        wizard = MagicMock()
        step = AIProviderStep(wizard)
        step.handle_action("confirm")
        assert step._valid

    def test_on_skip_returns_skipped(self):
        """on_skip returns ai_provider=skipped."""
        wizard = MagicMock()
        step = AIProviderStep(wizard)
        result = step.on_skip()
        assert result == {"ai_provider": "skipped"}

    def test_not_required(self):
        """AI Provider is optional."""
        wizard = MagicMock()
        step = AIProviderStep(wizard)
        assert not step.required


class TestTerminalBackendStep:
    """Test the Terminal Backend step."""

    def test_handle_action_skip(self):
        """Skip action validates."""
        wizard = MagicMock()
        step = TerminalBackendStep(wizard)
        step.handle_action("skip")
        assert step._skipped
        assert step._valid

    def test_handle_action_confirm(self):
        """Confirm action validates."""
        wizard = MagicMock()
        step = TerminalBackendStep(wizard)
        step.handle_action("confirm")
        assert step._valid

    def test_on_skip_returns_skipped(self):
        """on_skip returns terminal_backend=skipped."""
        wizard = MagicMock()
        step = TerminalBackendStep(wizard)
        result = step.on_skip()
        assert result == {"terminal_backend": "skipped"}

    def test_not_required(self):
        """Terminal Backend is optional."""
        wizard = MagicMock()
        step = TerminalBackendStep(wizard)
        assert not step.required


class TestMessagingStep:
    """Test the Messaging Platforms step."""

    def test_handle_action_skip(self):
        """Skip action validates."""
        wizard = MagicMock()
        step = MessagingStep(wizard)
        step.handle_action("skip")
        assert step._skipped
        assert step._valid

    def test_on_skip_returns_skipped(self):
        """on_skip returns messaging=skipped."""
        wizard = MagicMock()
        step = MessagingStep(wizard)
        result = step.on_skip()
        assert result == {"messaging": "skipped"}

    def test_not_required(self):
        """Messaging is optional."""
        wizard = MagicMock()
        step = MessagingStep(wizard)
        assert not step.required


class TestGmailStep:
    """Test the Gmail step."""

    def test_handle_action_skip(self):
        """Skip action validates."""
        wizard = MagicMock()
        step = GmailStep(wizard)
        step.handle_action("skip")
        assert step._skipped
        assert step._valid

    def test_on_skip_returns_skipped(self):
        """on_skip returns gmail=skipped."""
        wizard = MagicMock()
        step = GmailStep(wizard)
        result = step.on_skip()
        assert result == {"gmail": "skipped"}

    def test_not_required(self):
        """Gmail is optional."""
        wizard = MagicMock()
        step = GmailStep(wizard)
        assert not step.required


class TestGitHubStep:
    """Test the GitHub step."""

    def test_handle_action_skip(self):
        """Skip action validates."""
        wizard = MagicMock()
        step = GitHubStep(wizard)
        step.handle_action("skip")
        assert step._skipped
        assert step._valid

    def test_on_skip_returns_skipped(self):
        """on_skip returns github=skipped."""
        wizard = MagicMock()
        step = GitHubStep(wizard)
        result = step.on_skip()
        assert result == {"github": "skipped"}

    def test_not_required(self):
        """GitHub is optional."""
        wizard = MagicMock()
        step = GitHubStep(wizard)
        assert not step.required


class TestVoiceStep:
    """Test the Voice/TTS step."""

    def test_handle_action_skip(self):
        """Skip action validates."""
        wizard = MagicMock()
        step = VoiceStep(wizard)
        step.handle_action("skip")
        assert step._skipped
        assert step._valid

    def test_on_skip_returns_skipped(self):
        """on_skip returns voice=skipped."""
        wizard = MagicMock()
        step = VoiceStep(wizard)
        result = step.on_skip()
        assert result == {"voice": "skipped"}

    def test_not_required(self):
        """Voice is optional."""
        wizard = MagicMock()
        step = VoiceStep(wizard)
        assert not step.required


class TestMemoryStep:
    """Test the Memory Provider step."""

    def test_handle_action_skip(self):
        """Skip action validates."""
        wizard = MagicMock()
        step = MemoryStep(wizard)
        step.handle_action("skip")
        assert step._skipped
        assert step._valid

    def test_on_skip_returns_skipped(self):
        """on_skip returns memory=skipped."""
        wizard = MagicMock()
        step = MemoryStep(wizard)
        result = step.on_skip()
        assert result == {"memory": "skipped"}

    def test_not_required(self):
        """Memory is optional."""
        wizard = MagicMock()
        step = MemoryStep(wizard)
        assert not step.required


class TestToolsStep:
    """Test the Tools step."""

    def test_handle_action_skip(self):
        """Skip action validates."""
        wizard = MagicMock()
        step = ToolsStep(wizard)
        step.handle_action("skip")
        assert step._skipped
        assert step._valid

    def test_on_skip_returns_skipped(self):
        """on_skip returns tools=skipped."""
        wizard = MagicMock()
        step = ToolsStep(wizard)
        result = step.on_skip()
        assert result == {"tools": "skipped"}

    def test_not_required(self):
        """Tools is optional."""
        wizard = MagicMock()
        step = ToolsStep(wizard)
        assert not step.required


class TestAgentSettingsStep:
    """Test the Agent Settings step."""

    def test_handle_action_skip(self):
        """Skip action validates."""
        wizard = MagicMock()
        step = AgentSettingsStep(wizard)
        step.handle_action("skip")
        assert step._skipped
        assert step._valid

    def test_on_skip_returns_skipped(self):
        """on_skip returns agent_settings=skipped."""
        wizard = MagicMock()
        step = AgentSettingsStep(wizard)
        result = step.on_skip()
        assert result == {"agent_settings": "skipped"}

    def test_not_required(self):
        """Agent Settings is optional."""
        wizard = MagicMock()
        step = AgentSettingsStep(wizard)
        assert not step.required


class TestReviewStep:
    """Test the Review Configuration step."""

    def test_initial_state(self):
        """ReviewStep starts at first section."""
        wizard = MagicMock()
        wizard.config = {}
        step = ReviewStep(wizard)
        assert step._selected_section == 0

    def test_navigate_sections(self):
        """Up/down arrows navigate sections."""
        wizard = MagicMock()
        wizard.config = {}
        step = ReviewStep(wizard)
        step.handle_action("down")
        assert step._selected_section == 1
        step.handle_action("up")
        assert step._selected_section == 0

    def test_confirm_finishes(self):
        """Confirm action sets valid."""
        wizard = MagicMock()
        wizard.config = {}
        step = ReviewStep(wizard)
        step.handle_action("confirm")
        assert step._valid

    def test_edit_section_returns_step_name(self):
        """Edit action returns edit:step_name for going back."""
        wizard = MagicMock()
        wizard.config = {
            "language": "en",
            "timezone": "UTC",
            "user_name": "Test",
            "workspace": "/tmp",
        }
        step = ReviewStep(wizard)
        step._selected_section = 0  # Language
        result = step.handle_action("edit")
        assert result == "edit:language"

    def test_edit_timezone_section(self):
        """Edit on timezone returns edit:timezone."""
        wizard = MagicMock()
        wizard.config = {
            "language": "en",
            "timezone": "UTC",
            "user_name": "Test",
            "workspace": "/tmp",
        }
        step = ReviewStep(wizard)
        step._selected_section = 1  # Timezone
        result = step.handle_action("edit")
        assert result == "edit:timezone"

    def test_edit_user_name_section(self):
        """Edit on user_name returns edit:user_name."""
        wizard = MagicMock()
        wizard.config = {
            "language": "en",
            "timezone": "UTC",
            "user_name": "Test",
            "workspace": "/tmp",
        }
        step = ReviewStep(wizard)
        step._selected_section = 2  # User Name
        result = step.handle_action("edit")
        assert result == "edit:user_name"

    def test_edit_workspace_section(self):
        """Edit on workspace returns edit:workspace."""
        wizard = MagicMock()
        wizard.config = {
            "language": "en",
            "timezone": "UTC",
            "user_name": "Test",
            "workspace": "/tmp",
        }
        step = ReviewStep(wizard)
        step._selected_section = 3  # Workspace
        result = step.handle_action("edit")
        assert result == "edit:workspace"

    def test_edit_ai_provider_section(self):
        """Edit on AI Provider returns edit:ai_provider."""
        wizard = MagicMock()
        wizard.config = {
            "language": "en",
            "timezone": "UTC",
            "user_name": "Test",
            "workspace": "/tmp",
        }
        step = ReviewStep(wizard)
        step._selected_section = 4  # AI Provider
        result = step.handle_action("edit")
        assert result == "edit:ai_provider"

    def test_sections_with_config_values(self):
        """Sections display actual config values."""
        wizard = MagicMock()
        wizard.config = {
            "language": "fr",
            "timezone": "Europe/Paris",
            "user_name": "Alice",
            "workspace": "/home/alice/projects",
        }
        step = ReviewStep(wizard)
        sections = step._get_sections()
        assert ("Language", "fr") in sections
        assert ("Timezone", "Europe/Paris") in sections
        assert ("User Name", "Alice") in sections
        assert ("Workspace", "/home/alice/projects") in sections


class TestFinishStep:
    """Test the Finish step."""

    def test_initial_state(self):
        """FinishStep starts with no launch choice."""
        wizard = MagicMock()
        wizard.config = {}
        wizard.checkpoint = SetupCheckpoint()
        step = FinishStep(wizard)
        assert step._launch_choice is None

    def test_handle_action_1_launches_terminal(self):
        """Pressing '1' sets terminal launch choice."""
        wizard = MagicMock()
        wizard.config = {}
        wizard.checkpoint = SetupCheckpoint()
        step = FinishStep(wizard)
        result = step.handle_action("1")
        assert result == "launch"
        assert step._launch_choice == "1"

    def test_handle_action_2_launches_browser(self):
        """Pressing '2' sets browser launch choice."""
        wizard = MagicMock()
        wizard.config = {}
        wizard.checkpoint = SetupCheckpoint()
        step = FinishStep(wizard)
        result = step.handle_action("2")
        assert result == "launch"
        assert step._launch_choice == "2"

    def test_handle_action_3_launches_both(self):
        """Pressing '3' sets both launch choice."""
        wizard = MagicMock()
        wizard.config = {}
        wizard.checkpoint = SetupCheckpoint()
        step = FinishStep(wizard)
        result = step.handle_action("3")
        assert result == "launch"
        assert step._launch_choice == "3"

    def test_unknown_action_returns_none(self):
        """Unknown key returns None."""
        wizard = MagicMock()
        wizard.config = {}
        wizard.checkpoint = SetupCheckpoint()
        step = FinishStep(wizard)
        assert step.handle_action("up") is None


# =============================================================================
# UI Helper Tests
# =============================================================================


class TestIconHelper:
    """Test the _icon helper function."""

    def test_returns_emoji_for_known_steps(self):
        """Known step names return emoji strings."""
        assert _icon("language") is not None
        assert len(_icon("language")) > 0

    def test_fallback_for_unknown(self):
        """Unknown step names return fallback diamond."""
        assert _icon("nonexistent") == "◇"

    def test_all_icons_have_values(self):
        """All icons in _ICONS have non-empty values."""
        for key, value in _ICONS.items():
            assert value, f"Icon for {key} is empty"
            assert len(value) > 0, f"Icon for {key} is too short"


class TestRenderProgress:
    """Test the progress bar rendering."""

    def test_returns_panel(self):
        """_render_progress returns a Panel."""
        panel = _render_progress(3, 15, "Test Step")
        assert "Step 3 of 15" in _rich_text(panel)

    def test_first_step_shows_properly(self):
        """First step shows Step 1 of N."""
        panel = _render_progress(1, 15, "Language")
        assert "Step 1 of 15" in _rich_text(panel)

    def test_last_step(self):
        """Last step shows Step N of N."""
        panel = _render_progress(15, 15, "Finish")
        assert "Step 15 of 15" in _rich_text(panel)

    def test_without_label(self):
        """Progress can be rendered without a label."""
        panel = _render_progress(1, 15)
        assert "Step 1 of 15" in _rich_text(panel)


class TestRenderNav:
    """Test the navigation bar rendering."""

    def test_shows_back_when_can_back(self):
        """Back button shown when can_back is True."""
        panel = _render_nav(can_back=True, can_next=False)
        assert "Back" in _rich_text(panel)

    def test_hides_back_when_cannot_back(self):
        """Back button is dimmed when can_back is False."""
        panel = _render_nav(can_back=False, can_next=False)
        rendered = _rich_text(panel)
        # Back should still appear but dimmed
        assert "Back" in rendered

    def test_shows_next_when_can_next(self):
        """Next button shown when can_next is True."""
        panel = _render_nav(can_back=False, can_next=True)
        assert "Next" in _rich_text(panel)

    def test_shows_skip_when_can_skip(self):
        """Skip button shown for optional steps."""
        panel = _render_nav(can_back=False, can_next=False, can_skip=True)
        assert "Skip" in _rich_text(panel)

    def test_hides_skip_when_not_skip(self):
        """Skip button hidden for required steps."""
        panel = _render_nav(can_back=False, can_next=False, can_skip=False)
        assert "Skip" not in _rich_text(panel)

    def test_shows_save_and_exit(self):
        """Save & Exit always shown."""
        panel = _render_nav(can_back=False, can_next=False)
        assert "Save & Exit" in _rich_text(panel)

    def test_shows_cancel(self):
        """Cancel always shown."""
        panel = _render_nav(can_back=False, can_next=False)
        assert "Cancel" in _rich_text(panel)


class TestRenderSuccessBar:
    """Test the success indicator bar."""

    def test_shows_message(self):
        """Success bar shows the given message."""
        panel = _render_success_bar("Language set to English")
        assert "Language set to English" in _rich_text(panel)


# =============================================================================
# Wizard Tests
# =============================================================================


class TestAdvancedSetupWizardBuildSteps:
    """Test the wizard's step building."""

    def test_build_steps_creates_all_steps(self):
        """_build_steps creates all 15 steps from the registry."""
        wizard = AdvancedSetupWizard()
        wizard._build_steps()
        assert len(wizard.steps) == 15
        assert len(wizard.steps) == len(_STEP_REGISTRY)

    def test_build_steps_correct_order(self):
        """Steps are built in registry order."""
        wizard = AdvancedSetupWizard()
        wizard._build_steps()
        step_names = [s.name for s in wizard.steps]
        assert step_names == [
            "language", "timezone", "user_name", "workspace",
            "ai_provider", "terminal_backend", "messaging",
            "gmail", "github", "voice", "memory", "tools",
            "agent_settings", "review", "finish",
        ]

    def test_steps_have_correct_step_numbers(self):
        """Each step has the correct step_number."""
        wizard = AdvancedSetupWizard()
        wizard._build_steps()
        for step in wizard.steps:
            assert step.step_number >= 1
            assert step.step_number <= 15
            assert step.total_steps == 15

    def test_steps_have_wizard_reference(self):
        """Each step references back to the wizard."""
        wizard = AdvancedSetupWizard()
        wizard._build_steps()
        for step in wizard.steps:
            assert step.wizard is wizard

    def test_get_step_index_finds_steps(self):
        """_get_step_index returns correct index by name."""
        wizard = AdvancedSetupWizard()
        wizard._build_steps()
        assert wizard._get_step_index("language") == 0
        assert wizard._get_step_index("review") == 13
        assert wizard._get_step_index("finish") == 14

    def test_get_step_index_missing(self):
        """_get_step_index returns -1 for unknown step."""
        wizard = AdvancedSetupWizard()
        wizard._build_steps()
        assert wizard._get_step_index("nonexistent") == -1


class TestAdvancedSetupWizardNavigation:
    """Test the wizard's navigation logic."""

    def test_initial_index_is_zero(self):
        """Wizard starts at step 0."""
        wizard = AdvancedSetupWizard()
        wizard._build_steps()
        assert wizard._current_index == 0

    def test_process_action_confirm_returns_next(self):
        """Confirm action returns 'next'."""
        wizard = AdvancedSetupWizard()
        wizard._build_steps()
        step = wizard.steps[0]
        assert wizard._process_action(step, "confirm") == "next"

    def test_process_action_back_returns_back(self):
        """Back action returns 'back'."""
        wizard = AdvancedSetupWizard()
        wizard._build_steps()
        step = wizard.steps[0]
        assert wizard._process_action(step, "back") == "back"

    def test_process_action_skip_returns_skip(self):
        """Skip action returns 'skip'."""
        wizard = AdvancedSetupWizard()
        wizard._build_steps()
        step = wizard.steps[4]  # AI Provider (optional)
        assert wizard._process_action(step, "skip") == "skip"

    def test_process_action_save_returns_save(self):
        """Save action returns 'save'."""
        wizard = AdvancedSetupWizard()
        wizard._build_steps()
        step = wizard.steps[0]
        assert wizard._process_action(step, "save") == "save"

    def test_process_action_save_exit_returns_save_exit(self):
        """Save & Exit action returns 'save_exit'."""
        wizard = AdvancedSetupWizard()
        wizard._build_steps()
        step = wizard.steps[0]
        assert wizard._process_action(step, "save_exit") == "save_exit"

    def test_process_action_cancel_returns_cancel(self):
        """Cancel action returns 'cancel'."""
        wizard = AdvancedSetupWizard()
        wizard._build_steps()
        step = wizard.steps[0]
        assert wizard._process_action(step, "cancel") == "cancel"

    def test_process_action_launch_returns_launch(self):
        """Launch action returns 'launch'."""
        wizard = AdvancedSetupWizard()
        wizard._build_steps()
        step = wizard.steps[14]  # Finish
        assert wizard._process_action(step, "launch") == "launch"

    def test_process_action_unknown_returns_none(self):
        """Unknown action returns None."""
        wizard = AdvancedSetupWizard()
        wizard._build_steps()
        step = wizard.steps[0]
        assert wizard._process_action(step, "unknown") is None


class TestAdvancedSetupWizardState:
    """Test the wizard's internal state management."""

    def test_running_flag_defaults_to_true(self):
        """Wizard starts in running state."""
        wizard = AdvancedSetupWizard()
        assert wizard._running

    def test_edit_return_defaults_to_false(self):
        """Edit return flag starts as False."""
        wizard = AdvancedSetupWizard()
        assert not wizard._edit_return

    def test_config_starts_empty(self):
        """Wizard config starts empty."""
        wizard = AdvancedSetupWizard()
        assert wizard.config == {}

    def test_checkpoint_starts_none(self):
        """Wizard checkpoint starts as None."""
        wizard = AdvancedSetupWizard()
        assert wizard.checkpoint is None


# =============================================================================
# Registry Tests
# =============================================================================


class TestStepRegistry:
    """Test the _STEP_REGISTRY global."""

    def test_15_steps(self):
        """Registry has exactly 15 steps."""
        assert len(_STEP_REGISTRY) == 15

    def test_unique_step_numbers(self):
        """Each step has a unique number."""
        numbers = [num for _, _, num in _STEP_REGISTRY]
        assert len(numbers) == len(set(numbers))
        assert sorted(numbers) == list(range(1, 16))

    def test_unique_names(self):
        """Each step has a unique name."""
        names = [name for name, _, _ in _STEP_REGISTRY]
        assert len(names) == len(set(names))

    def test_first_step_is_language(self):
        """First step is language."""
        assert _STEP_REGISTRY[0][0] == "language"

    def test_last_step_is_finish(self):
        """Last step is finish."""
        assert _STEP_REGISTRY[-1][0] == "finish"

    def test_required_steps(self):
        """Required steps cannot be skipped."""
        required_names = {"language", "timezone", "user_name", "workspace"}
        for name, step_cls, _ in _STEP_REGISTRY:
            # Instantiate to check the required flag
            wizard = MagicMock()
            step = step_cls(wizard)
            step.name = name
            if name in required_names:
                assert step.required, f"{name} should be required"
            else:
                assert not step.required, f"{name} should be optional"


# =============================================================================
# Entry Point Tests
# =============================================================================


class TestBackupConfig:
    """Test backup_config function."""

    def test_backup_existing_config(self, tmp_path, monkeypatch):
        """Backup creates a .bak file when config exists."""
        monkeypatch.setenv("AETHEROS_HOME", str(tmp_path))
        config_path = tmp_path / "config.yaml"
        config_path.write_text("model: test", encoding="utf-8")
        backup_config()
        # Should create a backup file
        backups = list(tmp_path.glob("config.yaml.bak.*"))
        assert len(backups) == 1

    def test_backup_no_config_no_crash(self, tmp_path, monkeypatch):
        """Backup does nothing when no config exists."""
        monkeypatch.setenv("AETHEROS_HOME", str(tmp_path))
        backup_config()  # should not raise

    def test_backup_preserves_original(self, tmp_path, monkeypatch):
        """Backup preserves the original config content."""
        monkeypatch.setenv("AETHEROS_HOME", str(tmp_path))
        config_path = tmp_path / "config.yaml"
        config_path.write_text("model: test", encoding="utf-8")
        backup_config()
        assert config_path.read_text(encoding="utf-8") == "model: test"
