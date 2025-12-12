FROM node:18-alpine AS build
WORKDIR /app

# Copy package files
COPY package*.json ./

RUN npm config set registry https://registry.npmjs.org/ && \
    npm config set fetch-timeout 600000 && \
    npm config set fetch-retry-mintimeout 20000 && \
    npm config set fetch-retry-maxtimeout 120000 && \
    npm install --no-audit --no-fund || \
    (echo "First attempt failed, cleaning cache and retrying..." && \
    npm cache clean --force && \
    npm install --no-audit --no-fund) || \
    (echo "Second attempt failed, trying with legacy peer deps..." && \
    npm install --no-audit --no-fund --legacy-peer-deps)

COPY . .

RUN npm run build

FROM nginx:alpine

COPY --from=build /app/build /usr/share/nginx/html

COPY nginx.conf /etc/nginx/nginx.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]