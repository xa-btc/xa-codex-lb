## ADDED Requirements

### Requirement: Dark native caption

The Windows host SHALL request a dark native caption with light text on supported systems and defer to system colors in high contrast mode.

#### Scenario: Native window opens

- **WHEN** the host creates its main window with high contrast disabled
- **THEN** it requests dark caption styling before showing the window.
