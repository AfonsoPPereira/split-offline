# A record found by a random token, of which only the digest is stored.
# SHA-256 is enough here: unlike passwords, 256-bit random tokens cannot be guessed.
module TokenAuthenticated
  extend ActiveSupport::Concern

  included do
    attr_reader :token
    scope :active, -> { where(expires_at: Time.current..) }
    before_validation :generate_token, on: :create
  end

  class_methods do
    def find_by_token(token)
      active.find_by(token_digest: digest(token)) if token.is_a?(String) && token.present?
    end

    def digest(token) = Digest::SHA256.hexdigest(token)
  end

  private

  def generate_token
    @token = SecureRandom.urlsafe_base64(32)
    self.token_digest = self.class.digest(@token)
  end
end
