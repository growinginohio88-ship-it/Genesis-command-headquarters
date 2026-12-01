# One-time source archive upload

The source archive has already been inspected and its exact SHA-256 is recorded in `1.1_SOURCE_INTAKE.md`. The import workflow is prepared; it will not accept a different archive.

## Required browser action

1. Open the repository's Releases page: https://github.com/growinginohio88-ship-it/Genesis-command-headquarters/releases
2. Choose **Draft a new release**.
3. Use tag `honor-of-empires-source-intake` (create the tag from `main`).
4. Set the title to `Honor of Empires 1.1 Source Intake`.
5. Attach the supplied file `HonorOfEmpires-1.1-source.zip` as the release asset. Do not rename it.
6. Publish the release. It is an internal source-transfer release, not a public game release. Publishing automatically starts the importer workflow.

Use this exact archive:
- Use the attached `HonorOfEmpires-1.1-source.zip` file supplied in the ChatGPT conversation.
- SHA-256: `80f486836c34886046bd8bc135f3588a02923af2aee7197931b828e516dff06d`

## Automatic import

Publishing the release automatically starts **Import Honor of Empires 1.1 source**. The workflow downloads the named asset, checks the SHA-256, rejects unsafe ZIP paths, extracts to `honor-of-empires/`, installs the Android build workflow, validates JavaScript syntax and the frozen 807-territory map, then opens a source-import pull request. You do not need to run the workflow manually. Do not upload loose source files or change the archive name.

The import workflow does not upload or use the Play signing keystore. The source import PR should be reviewed alongside the native CI build and emulator results before the source is marked approved.
