module ApplicationCable
  class Connection < ActionCable::Connection::Base
    identified_by :current_user

    # The browser sends the same HttpOnly cookie as for normal requests.
    def connect
      session = Session.find_by_token(cookies[ApplicationController::SESSION_COOKIE])
      self.current_user = session&.user || reject_unauthorized_connection
    end
  end
end
