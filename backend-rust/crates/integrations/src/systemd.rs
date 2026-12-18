//! Asks the service manager about a unit, without going through a shell.

use std::time::Duration;

use tokio::process::Command;

const DEADLINE: Duration = Duration::from_secs(3);

#[derive(Debug, PartialEq, Eq)]
pub enum UnitState {
    Active,
    /// `systemctl` answered with another state (inactive, failed, …).
    NotActive,
    /// No answer: `systemctl` is missing, hung, or does not know the unit.
    Unknown,
}

pub async fn unit_state(unit: &str) -> UnitState {
    let mut command = Command::new("systemctl");
    command.args(["is-active", unit]).kill_on_drop(true);
    let Ok(Ok(output)) = tokio::time::timeout(DEADLINE, command.output()).await else {
        return UnitState::Unknown;
    };
    // A non-zero exit still prints the state on stdout.
    match String::from_utf8_lossy(&output.stdout).trim() {
        "active" => UnitState::Active,
        "" | "unknown" => UnitState::Unknown,
        _ => UnitState::NotActive,
    }
}
