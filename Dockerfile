# Pin n8n 1.123.x (lighter 1.x runtime without mandatory 2.x multi-process task runners)
FROM docker.io/n8nio/n8n:1.123.4

# Ensure /home/node/.n8n exists with secure permissions for the non-root `node` user
USER root
RUN mkdir -p /home/node/.n8n \
    && chown -R node:node /home/node/.n8n \
    && chmod 700 /home/node/.n8n

USER node

# Render Free Tier (512 MB RAM) defaults:
# - Port 10000 is Render's default web service port
# - NODE_OPTIONS caps V8 heap at 256 MB + N8N_RUNNERS_ENABLED=false avoids spawning extra Node processes
# - N8N_PROXY_HOPS=1 + N8N_PROTOCOL=https handles Render's TLS-terminating proxy
ENV PORT=10000 \
    N8N_PORT=10000 \
    N8N_LISTEN_ADDRESS=0.0.0.0 \
    N8N_PROTOCOL=https \
    N8N_PROXY_HOPS=1 \
    NODE_OPTIONS="--max-old-space-size=256" \
    N8N_RUNNERS_ENABLED=false \
    N8N_DEFAULT_BINARY_DATA_MODE=filesystem \
    DB_TYPE=postgresdb \
    DB_POSTGRESDB_PORT=5432 \
    DB_POSTGRESDB_POOL_SIZE=2 \
    DB_POSTGRESDB_SSL_ENABLED=true \
    DB_POSTGRESDB_CONNECTION_TIMEOUT=30000 \
    N8N_DIAGNOSTICS_ENABLED=false \
    N8N_PERSONALIZATION_ENABLED=false \
    EXECUTIONS_DATA_PRUNE=true \
    EXECUTIONS_DATA_MAX_AGE=72 \
    EXECUTIONS_DATA_SAVE_ON_SUCCESS=none \
    EXECUTIONS_DATA_SAVE_ON_ERROR=all

EXPOSE 10000
