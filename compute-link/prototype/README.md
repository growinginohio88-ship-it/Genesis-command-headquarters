# Genesis Compute Link — GCL-001 / 0.1
High priority internal R&D, approved 2026-12-30. One Windows laptop and one Android phone. No paid services. No physical RAM pooling or Windows-wide acceleration claimed.

## First run (trusted home Wi-Fi only)
1. Download `Start Compute Link.cmd` and `compute_link.py` to the same folder on the Windows laptop.
2. Connect both devices to the same trusted private Wi-Fi. Do not forward any router port.
3. Double-click **Start Compute Link.cmd**. The launcher checks for an existing Python 3.10+ installation; if missing, it asks permission to install Python 3.13 from the official publisher via WinGet. This initial download requires internet. No pip dependencies, no forced upgrade of compatible Python. If WinGet is unavailable or fails, the launcher provides the official manual download URL.
4. Confirm the suggested private laptop IPv4 address (check the Wi-Fi adapter in `ipconfig` if necessary). If Windows prompts for firewall access, allow only Private networks; never enable public network access.
5. The laptop controller opens in the browser automatically; if not, open its printed URL manually. Open the printed phone URL in Chrome on the phone. The laptop URL contains the admin credential; do not send it to the phone or share screenshots of the URLs. Session keys are random and expire when the server stops. Keep both tabs visible and the phone cool.
6. Click **1. Laptop only** on the laptop. Wait for finished=true. Click **2. Laptop + phone**. Compare baseline_seconds, seconds, jobs_by_device, results_match_baseline and speedup. Both devices must contribute and all results must match before speedup is reported. Repeat three times; report all results, including regressions. Do not start overlapping runs.
7. Pause the worker or click Stop test at any time. Close the tabs and press Ctrl+C in Command Prompt to stop the server. Do not use unattended or for extended workloads.

## Test interpretation
- One worker thread per browser, identical deterministic integer arithmetic for both modes. This measures this particular distributed workload, including HTTP polling and scheduling overhead; it does not establish general PC acceleration. The 350 ms polling interval may dominate short tasks, so a first test is principally a connectivity/integrity demonstration.
- Laptop-only baseline comparison is a check for accidental computation errors, not cryptographic verification against malicious workers.
- Expired leases can be reassigned after 15 seconds; runs stop accepting work after 120 seconds. No automatic thermal sensor or battery control in browser prototype. Manually stop if hot, low battery, or unstable. Browser may suspend background tabs.
- No arbitrary remote code execution, access to project files, or credentials required. HTTP is not encrypted; use only a trusted private network. This is not production security.
- If paired run is slower, profile polling and tune chunk size before drawing conclusions. The next version should implement immediate task dispatch, automatic chunk calibration, multi-core workers with caps, native Android thermal monitoring, encrypted authenticated transport and reproducible real asset workloads.

## Next gates
GCL-002: real-device baseline and combined repeatable results; disconnect/reconnect test.
GCL-003: actual Genesis asset processing or game simulation adapter; compare throughput, RAM use and power.
GCL-004: bounded remote cache experiment, compare to local SSD and document latency. No system paging driver until safety and performance are established.
GCL-005: research native Android GPU/CPU acceleration and platform-specific integrations.

Status: implementation and Windows bootstrap committed; clean Windows install, existing-Python detection, cancellation, and actual hardware tests pending. No existing production branches modified.
