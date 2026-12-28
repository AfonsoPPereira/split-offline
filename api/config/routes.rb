Rails.application.routes.draw do
  # Liveness: the app booted. Does not touch the database.
  get "up" => "rails/health#show", as: :rails_health_check

  # Readiness: the app can serve requests, database included.
  get "health" => "health#show"

  # Same origin as the web app, so the session cookie needs no CORS.
  scope "api" do
    mount ActionCable.server => "/cable"
    resource :demo, only: :show, controller: "demo"
    resource :account, only: %i[show create destroy]
    resource :session, only: %i[create destroy]
    resources :groups, only: %i[index show create] do
      resources :invites, only: :create
      resource :membership, only: :destroy
      resource :sync, only: :create
      resources :changes, only: :index
    end
    post "invites/accept" => "invites#accept"
  end

  root "web#show"
  get "*path" => "web#show", constraints: ->(request) { !request.path.start_with?("/api/") }
end
