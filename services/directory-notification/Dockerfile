FROM node:22-alpine
ENV NODE_ENV=production PORT=3002
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY src ./src
USER node
EXPOSE 3002
CMD ["node", "src/server.js"]
