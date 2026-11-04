FROM python:3.11-slim-bookworm

# Install system tooling (git, curl, build essentials, Node.js for Claude Code, gosu for user switching).
# Python stays in the base image for the bootstrap Ralph loop (ralph/ralph_flow.py).
# default-mysql-client is the MySQL protocol client (mariadb-client on bookworm),
# for poking at the harness and app databases from the shell.
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    git \
    curl \
    jq \
    build-essential \
    ca-certificates \
    gosu \
    gnupg \
    lsb-release \
    lsof \
    default-mysql-client \
  && rm -rf /var/lib/apt/lists/*

# Install Node.js 24.x LTS (supported to 2028-04).
RUN curl -fsSL https://deb.nodesource.com/setup_24.x | bash - \
  && apt-get install -y nodejs \
  && rm -rf /var/lib/apt/lists/*

# Install Docker CLI + compose plugin. The harness starts sandboxes through the
# host's Docker (DockerProvider), and `docker compose up` runs the template app.
RUN curl -fsSL https://download.docker.com/linux/debian/gpg | gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg \
  && echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/debian $(lsb_release -cs) stable" | tee /etc/apt/sources.list.d/docker.list > /dev/null \
  && apt-get update \
  && apt-get install -y --no-install-recommends docker-ce-cli docker-compose-plugin \
  && rm -rf /var/lib/apt/lists/*

# Install GitHub CLI (gh)
RUN curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg | gpg --dearmor -o /usr/share/keyrings/githubcli-archive-keyring.gpg \
  && echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" | tee /etc/apt/sources.list.d/github-cli.list > /dev/null \
  && apt-get update \
  && apt-get install -y --no-install-recommends gh \
  && rm -rf /var/lib/apt/lists/*

# npm global bin path
ENV NPM_CONFIG_PREFIX=/home/app/.npm-global
ENV DISABLE_AUTOUPDATER=1
ENV CLAUDE_CODE_EFFORT_LEVEL=xhigh
ENV CLAUDE_CODE_DISABLE_ADAPTIVE_THINKING=1
ENV PATH="/home/app/.npm-global/bin:${PATH}"

# Non-root user and workspace setup
RUN useradd -m app \
  && groupadd -f docker \
  && usermod -aG docker app \
  && mkdir -p /workspace /opt/bootstrap /home/app/.npm-global /home/app/.pi/agent \
  && chown -R app:app /workspace /opt/bootstrap /home/app/.npm-global /home/app/.pi

# Install Claude Code globally.
# Pinned to @latest so a `--no-cache` rebuild (./run-claude.sh --build) always
# bakes the newest CLI. At runtime this install seeds the persistent
# designralph-npm-global volume; docker_setup/update-claude-code.sh then keeps it
# current on every start.
USER app
RUN npm install -g @anthropic-ai/claude-code@latest

# Install pi (pi.dev), the harness's second engine, the same way: @latest here
# seeds the npm-global volume, and docker_setup/update-pi.sh keeps it current on
# every start. --ignore-scripts per pi's docs (it needs no install scripts).
# Needs Node >= 22.19.
RUN npm install -g --ignore-scripts @earendil-works/pi-coding-agent@latest

# Install pnpm, the harness workspace's package manager. It switches itself to
# the version a repo pins in package.json's packageManager field.
RUN npm install -g pnpm@latest

# Install audio player for peon-ping, procps (ps, pkill: stopping stray dev
# servers and loops) + Playwright Chromium runtime libs
# (Playwright itself stays a project devDependency; only the OS libs Chromium
# needs to launch are baked here.)
USER root
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    alsa-utils \
    procps \
    libnss3 \
    libnspr4 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcups2 \
    libdrm2 \
    libxkbcommon0 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxrandr2 \
    libgbm1 \
    libpango-1.0-0 \
    libcairo2 \
    libasound2 \
    libatspi2.0-0 \
    libxshmfence1 \
    fonts-noto-color-emoji \
  && rm -rf /var/lib/apt/lists/*

# Bake Playwright browsers into the image at a fixed, persistent path, so
# neither the project's @playwright/test nor the npx-cached @playwright/mcp
# downloads a browser per session:
#   - chrome-for-testing for @playwright/mcp (pin the same version in .mcp.json)
#   - chromium for @playwright/test (pin the same version in package.json)
# Bump these pins together with the project's.
ENV PLAYWRIGHT_BROWSERS_PATH=/home/app/pw-browsers
USER app
RUN npx --yes @playwright/mcp@0.0.83 install-browser chrome-for-testing \
  && npx --yes playwright@1.64.1 install chromium
USER root

# Install peon-ping for terminal notifications (relay mode)
USER app
RUN mkdir -p /home/app/.claude \
  && curl -fsSL https://raw.githubusercontent.com/PeonPing/peon-ping/main/install.sh | bash -s -- --packs=peon \
  || true
# Backup peon-ping installation (volume mount will overwrite ~/.claude at runtime)
USER root
RUN cp -a /home/app/.claude /opt/peon-ping-backup 2>/dev/null || true

# Copy modular setup scripts into the image
COPY docker_setup/ /usr/local/bin/docker_setup/
RUN chmod +x /usr/local/bin/docker_setup/*.sh

# Copy entrypoint script
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

WORKDIR /workspace
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["/bin/bash"]
