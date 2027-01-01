# Privacy and locked folders

streamd has no account, no ads and no tracking. It doesn't report anything about you to anyone.

## What it connects to

- Whatever you ask it to play or search for
- GitHub, to see whether there's a new version of streamd and of yt-dlp
- Hugging Face and GitHub, when you download the dubbing models
- Public address and mailbox servers, when you start or join a party over the internet
- streamd.pages.dev, when a friend opens your invite link in a browser. The party ID comes after the `#`, which browsers don't send, and the film goes straight from your computer to theirs, encrypted

## Locked folders

Go to the first card on the home screen and choose **New locked folder**. Give it a name and a password, then drop files into it. They're encrypted, and videos play straight from the encrypted copy without a plain one being written to disk. If you forget the password, the files are gone. Nobody can reset it.

![The New locked folder window, with a name and a password](images/new-locked-folder.webp)

The folder's name still shows on your home screen, so you can tell your folders apart. The names of the files inside are encrypted too.

## Sharing a folder

A locked folder can be saved as a single `.streamd` file and sent to someone. They open it in streamd with the password.

## Locking the whole app

In **Settings, Privacy** you can set a passphrase for opening streamd and encrypt everything it stores. While a finished dub is playing, its sound is briefly on disk unencrypted, because the player has to read it. On a Mac you can unlock with Touch ID, on Windows with Windows Hello.

![The Privacy page in settings](images/settings-privacy.webp)

## How the encryption works

streamd uses post-quantum encryption. Someone could copy your files today and keep them until a quantum computer can break the older kinds of encryption. The kind streamd uses was designed with that in mind.

| | |
| --- | --- |
| **Locked folders** | Every file gets its own key, protected with ML-KEM-768. The content is encrypted with ChaCha20-Poly1305 |
| **Your password** | Stretched with Argon2id, using 256 MB of memory for each guess, which makes guessing slow and expensive |
| **`.streamd` files with a password** | The same as locked folders |
| **Watch together** | A new ML-KEM-768 key for every party. Video and chat are encrypted with ChaCha20-Poly1305 |
| **Your library and saved keys** | ML-KEM-768 and ChaCha20-Poly1305, signed with ML-DSA-65 so a changed file is refused |

ML-KEM and ML-DSA are the American standards for post-quantum cryptography, FIPS 203 and FIPS 204.

A good lock doesn't help with a weak password, or if someone already controls your computer. No outside expert has reviewed this code, so don't stake your safety on it.
