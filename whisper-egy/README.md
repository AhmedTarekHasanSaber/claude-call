Farida's Egyptian Whisper for the tablet (24.28): Whisper small fine-tuned on Egyptian Arabic
(IbrahimAmin/code-switched-egyptian-arabic-whisper-small, Apache-2.0), exported to the k2-fsa
sherpa-onnx format, int8. Files are split in 45 MB parts (name.partNN); the NAS joins them in
order and checks egy.sha256, then serves them to the tablet on the home Wi-Fi only.
Measured on 25 Egyptian clips (185 s): 44.7 % word errors vs 56.7 % for plain Whisper small.
