# One container that serves the website and the API.
#
# Build it from this folder:  docker build -t interview-prep .

# ---- Build the website ------------------------------------------------------
FROM node:24-bookworm-slim AS website
WORKDIR /app/Frontend
COPY Frontend/package*.json ./
RUN npm ci
COPY Frontend/ ./
RUN npm run build

# ---- The server -------------------------------------------------------------
# Ubuntu has the libraries that Chrome needs. Node comes from its official image.
FROM ubuntu:24.04
COPY --from=website /usr/local/bin/node /usr/local/bin/node
COPY --from=website /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
    && useradd --create-home node

WORKDIR /app/Backend

ENV NODE_ENV=production \
    PUPPETEER_CACHE_DIR=/opt/puppeteer \
    CHROME_SANDBOX=false

# tini cleans up the browser processes that are left after each PDF.
# The Noto fonts let resumes show Hindi and most other scripts.
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates tini unzip fonts-liberation fonts-noto-core \
    && rm -rf /var/lib/apt/lists/*

COPY Backend/package*.json ./
RUN npm ci --omit=dev --ignore-scripts

# Installs the Chrome version that this version of Puppeteer was tested with.
RUN apt-get update \
    && npx puppeteer browsers install chrome --install-deps \
    && rm -rf /var/lib/apt/lists/*

COPY Backend/ ./
COPY --from=website /app/Frontend/dist /app/Frontend/dist

# The server can't change its own files or act as root.
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
    CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((res) => process.exit(res.ok ? 0 : 1), () => process.exit(1))"

ENTRYPOINT [ "tini", "--" ]
CMD [ "node", "server.js" ]
