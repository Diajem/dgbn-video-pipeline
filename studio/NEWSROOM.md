# Collect approved scripts

Configure STUDIO_NEWSROOM_URL with the HTTPS origin of your newsroom on the Studio machine. Set a different random secret of at least 32 characters per brand in STUDIO_DGBN_TOKEN and STUDIO_DSN_TOKEN. Set matching secrets on the newsroom server and only authorise the brands this worker needs. Keep secrets outside Git. Use one Studio per brand.

Start Studio and choose Send to Video Studio on an approved script. Studio checks each configured brand once a minute. Refresh the project list after import. A receipt confirms draft creation only. The same revision keeps its local edits on retry. A new revision makes a new draft. A hold prevents pending collection but does not recall files already downloaded. Check the current revision before release.

Unset STUDIO_NEWSROOM_URL and restart to stop collection. Manual JSON import stays available. Run node studio/test-worker.mjs and node studio/test-handoff.mjs before use.
