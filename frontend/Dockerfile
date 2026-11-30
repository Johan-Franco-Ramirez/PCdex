FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:stable-alpine
COPY --from=build /app/dist /usr/share/nginx/html
ENV APP_HOST_PORT=8081 APP_ORIGIN=http://localhost:8081 NGINX_ENVSUBST_FILTER="^APP_(HOST_PORT|ORIGIN)$"
COPY nginx.conf /etc/nginx/templates/default.conf.template
EXPOSE 80
