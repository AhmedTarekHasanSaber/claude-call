FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 openssh-client curl jq sqlite3 tzdata iputils-ping dnsutils net-tools iproute2 ca-certificates adb ffmpeg fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/* \
    && npm install -g @anthropic-ai/claude-code
WORKDIR /app
COPY *.py entrypoint.sh tv.sh ssh_config.example devices.example.md /app/
COPY workspace /app/workspace
RUN chmod +x /app/entrypoint.sh /app/tv.sh && ln -sf /app/tv.sh /usr/local/bin/tv
ENTRYPOINT ["/app/entrypoint.sh"]
