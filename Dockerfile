# Build the Angular app
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Serve it with nginx, proxying /api to the backend
FROM nginx:1.29-alpine
COPY docker/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/play2048-ui/browser /usr/share/nginx/html
ENV BACKEND_URL=http://host.docker.internal:8080
EXPOSE 80
