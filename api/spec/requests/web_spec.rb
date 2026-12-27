require "rails_helper"

RSpec.describe "Serving the web app", type: :request do
  let(:index) { Pathname(Dir.mktmpdir).join("index.html") }

  before { stub_const("WebController::INDEX", index) }

  it "opens the app for any page of its router" do
    index.write("<h1>App</h1>")
    get "/groups/123/settle"
    expect(response.body).to eq("<h1>App</h1>")
    expect(response.headers["Cache-Control"]).to eq("no-cache")
  end

  it "does not hide unknown API paths behind the app" do
    index.write("<h1>App</h1>")
    get "/api/unknown"
    expect(response).to have_http_status(:not_found)
  end

  it "answers 404 when the web app was not built" do
    get "/"
    expect(response).to have_http_status(:not_found)
  end
end
