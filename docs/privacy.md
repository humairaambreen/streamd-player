# Privacy and locked folders

streamd has no account, no ads and no tracking. It doesn't report anything about you to anyone.

## What it connects to

- Whatever you ask it to play or search for
- GitHub, to see whether there's a new version of streamd and of yt-dlp
- Hugging Face and GitHub, when you download the dubbing models
- Public address and mailbox servers, when you start or join a party over the internet

## Locked folders

Go to the first card on the home screen and choose **New locked folder**. Give it a name and a password, then drop files into it. They're encrypted, and videos play straight from the encrypted copy without a plain one being written to disk. If you forget the password, the files are gone. Nobody can reset it.

![The New locked folder window, with a name and a password](images/new-locked-folder.webp)

The folder's own name isn't hidden, so you can tell your folders apart.

## Sharing a folder

A locked folder can be saved as a single `.streamd` file and sent to someone. They open it in streamd with the password.

## Locking the whole app

In **Settings, Privacy** you can set a passphrase for opening streamd and encrypt everything it stores. While a finished dub is playing, its sound is briefly on disk unencrypted, because the player has to read it. On a Mac you can unlock with Touch ID, on Windows with Windows Hello.

![The Privacy page in settings](images/settings-privacy.webp)

## The details

Files are encrypted with ChaCha20-Poly1305. The keys are protected with ML-KEM-768, and passwords are stretched with PBKDF2 or Argon2id. No outside expert has reviewed this code, so don't stake your safety on it.
