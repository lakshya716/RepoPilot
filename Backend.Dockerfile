FROM node:24-alpine
WORKDIR /app
RUN npm install --omit=dev pg@8.16.3
COPY *.mjs ./
USER node
CMD ["node","app.mjs"]
