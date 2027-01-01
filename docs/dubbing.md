# Dubbing

streamd can dub a film into another language in the actors' own voices. It all happens on your computer. The film, the voices and the text never leave it.

![The dubbing menu, open over Sintel](images/dub.webp)

## Start a dub

1. Go to **Settings, AI Features** and download the models. It's 7.2 GB, once.

   ![The AI Features page in settings, with the dubbing models installed](images/settings-ai.webp)

2. Play something and open the options button at the bottom right.
3. Pick a language under **AI Voice Dub** and press the button.

It dubs the film in sections of about 30 seconds, starting from where you are, and plays each one when it's ready. If you go back to the home screen it keeps working in the background. Finished sections are kept, so the next time you play them they start at once.

**Original Voice Bleed** lets some of the original voices through underneath.

## Languages

English, Hindi, Spanish, French, German, Japanese, Korean, Portuguese, Arabic, Chinese, Italian and Russian.

Hindi has had by far the most work. Swearing is translated as swearing.

## How long it takes

It depends on your graphics card. On a 2020 MacBook Air with M1 and 8 GB, 30 seconds of film takes several minutes, so start the dub well before you want to watch. A computer with a proper graphics card and more memory is much quicker.

## What it uses

| | Memory | Notes |
| --- | --- | --- |
| Works | 8 GB | Loads one model at a time, which is slow |
| Comfortable | 16 GB, or a card with 8 GB | Keeps the models loaded |

streamd uses your graphics card without any setup:

| | Translation, voices, listening | Removing the original voices |
| --- | --- | --- |
| Windows | Any card, through Vulkan | Any card, through DirectML |
| macOS | Apple GPU, through Metal | Apple GPU, through Core ML |
| Linux | Any card, through Vulkan | Processor. On NVIDIA it can use CUDA, see below |

If a model doesn't fit on the card, streamd runs it on the processor instead of giving up.

On Linux with an NVIDIA card, voice removal can use the card too. Install CUDA 12 and cuDNN 9, unpack the GPU build of [ONNX Runtime 1.23](https://github.com/microsoft/onnxruntime/releases/tag/v1.23.2), and start streamd with `ORT_DYLIB_PATH` pointing at its `libonnxruntime.so`.

## How it works

For each section, streamd:

1. splits the voices from the music and effects (UVR-MDX-NET),
2. finds who speaks when, and recognises each actor by voice (Silero VAD, WeSpeaker),
3. writes down what they say (Qwen3-ASR),
4. translates it so it fits the time the actor took (Gemma 4),
5. speaks each line in that actor's voice (Chatterbox),
6. listens to its own line, and says it again if words came out wrong,
7. cleans it, matches its loudness to the original and mixes it back over the music.

## Where it still goes wrong

Two people talking over each other can end up with one voice. A short line now and then gets the wrong actor or stays in the original language. Lips don't match, since the picture isn't touched.

## Using your own API key

Under **Advanced options** you can swap any step for an online service of your own, or pick different models.

![The advanced options, with one line for each step of the dub](images/settings-ai-advanced.webp)

If you do, that step's text or sound is sent to the service you chose.
