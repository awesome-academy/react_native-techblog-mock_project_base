FROM node:24-alpine
WORKDIR /app
COPY package.json server.mjs seed.json ./
COPY src ./src
RUN mkdir -p /app/data && chown node:node /app/data
ENV NODE_ENV=production API_DATA_DIR=/app/data
EXPOSE 4100
USER node
CMD ["node", "server.mjs"]
