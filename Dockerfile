# One image for the two long-running services (the API and the outside shop), for Railway or any
# container host. JB_SERVICE picks which one a container runs: api, shop, or all (both in one container).
# The web app is not in here: it deploys to Vercel from apps/web. See docs/DEPLOY.md.
FROM node:22-slim
WORKDIR /app
RUN npm install -g pnpm@9
COPY . .
# Dev dependencies too: both services run through tsx. The web app's dependencies are left out.
RUN pnpm install --frozen-lockfile --prod=false --filter "@jellybean/api..." --filter "@jellybean/merchant-outside..."
# Deliberate: the routes that sign for the demo family switch themselves off when NODE_ENV is
# "production". See docs/DEPLOY.md, "Risks".
ENV NODE_ENV=development
# The apps read and write /app/.secrets. Mount the API's volume there.
CMD ["bash", "scripts/start-hosted.sh"]
