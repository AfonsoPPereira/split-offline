# syntax=docker/dockerfile:1

# Production image: the Rails API, which also serves the built web app from the same origin.
#   docker build -t split-offline .
#   docker run -p 3000:3000 -e DATABASE_URL=... -e SECRET_KEY_BASE=... split-offline
# TLS must end at a proxy in front of it: cookies are sent over HTTPS only.

FROM node:26-slim AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM ruby:4.0.10-slim AS base
WORKDIR /rails
ENV RAILS_ENV=production BUNDLE_DEPLOYMENT=1 BUNDLE_PATH=/usr/local/bundle BUNDLE_WITHOUT=development:test
RUN apt-get update -qq && \
    apt-get install --no-install-recommends -y libpq5 && \
    rm -rf /var/lib/apt/lists /var/cache/apt/archives

FROM base AS build
RUN apt-get update -qq && \
    apt-get install --no-install-recommends -y build-essential git libpq-dev libyaml-dev pkg-config
COPY api/Gemfile api/Gemfile.lock ./
RUN bundle install && rm -rf "${BUNDLE_PATH}"/ruby/*/cache
COPY api/ ./
COPY --from=web /web/dist ./public

FROM base
RUN useradd rails --uid 1000 --create-home
COPY --from=build /usr/local/bundle /usr/local/bundle
COPY --from=build --chown=rails:rails /rails /rails
USER rails
EXPOSE 3000
CMD ["sh", "-c", "bin/rails db:prepare && exec bin/rails server -b 0.0.0.0"]
