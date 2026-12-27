# In production the API also serves the web app, so both share one origin.
# Any path that is not a file or an API route opens the app, which has its own router.
class WebController < ActionController::API
  INDEX = Rails.public_path.join("index.html")

  def show
    return head :not_found unless INDEX.exist?

    response.headers["Cache-Control"] = "no-cache"
    render html: INDEX.read.html_safe
  end
end
