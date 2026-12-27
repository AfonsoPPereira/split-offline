module Sync
  class InvalidMutation < StandardError; end

  # One change made on a device, checked strictly: "42" is not a number of cents.
  class Mutation
    UUID = /\A\h{8}-\h{4}-\h{4}-\h{4}-\h{12}\z/
    TYPES = %w[expense.create expense.update expense.delete settlement.create settlement.delete].freeze
    EXPENSE_FIELDS = %w[payer_id description amount_cents split_mode shares spent_on].freeze
    SETTLEMENT_FIELDS = %w[from_id to_id amount_cents settled_on].freeze
    # An amount without its split, or the other way round, could leave shares that do not add up.
    MONEY_FIELDS = %w[amount_cents split_mode shares].freeze

    attr_reader :id, :record_id, :base_version, :changes, :error

    def initialize(data)
      invalid!("mutation must be an object") unless data.is_a?(Hash)
      @id = uuid(data["mutation_id"], "mutation_id")
      @data = data
      check
    rescue InvalidMutation => error
      raise unless @id

      # A mutation with a valid ID gets a stored answer, even when the rest is wrong.
      @error = error.message
    end

    def valid? = error.nil?
    def record_type = @data["type"].split(".").first
    def action = @data["type"].split(".").last

    private

    def check
      invalid!("unknown type") unless TYPES.include?(@data["type"])
      @record_id = uuid(@data["record_id"], "record_id")
      @base_version = integer(@data["base_version"], "base_version")
      @changes = action == "delete" ? {} : checked_changes(@data["changes"])
    end

    def checked_changes(changes)
      invalid!("changes must be an object") unless changes.is_a?(Hash)
      fields = record_type == "expense" ? EXPENSE_FIELDS : SETTLEMENT_FIELDS
      unknown = changes.keys - fields
      missing = action == "create" ? fields - changes.keys : []
      invalid!("unknown fields: #{unknown.join(', ')}") if unknown.any?
      invalid!("missing fields: #{missing.join(', ')}") if missing.any? || changes.empty?
      if record_type == "expense" && (changes.keys & MONEY_FIELDS).size.between?(1, MONEY_FIELDS.size - 1)
        invalid!("amount and split must change together")
      end

      changes.to_h { |field, value| [ field, checked_value(field, value) ] }
    end

    def checked_value(field, value)
      case field
      when "amount_cents" then integer(value, field)
      when "shares" then checked_shares(value)
      when "spent_on", "settled_on" then date(value, field)
      when /_id\z/ then uuid(value, field)
      else value.is_a?(String) ? value : invalid!("#{field} must be a text")
      end
    end

    def checked_shares(shares)
      invalid!("shares must be an object") unless shares.is_a?(Hash)
      shares.to_h { |user_id, cents| [ uuid(user_id, "shares"), integer(cents, "shares") ] }
    end

    def uuid(value, field)
      value.is_a?(String) && value.match?(UUID) ? value.downcase : invalid!("#{field} must be a UUID")
    end

    def integer(value, field)
      value.is_a?(Integer) && value.between?(0, 2**31 - 1) ? value : invalid!("#{field} must be a whole number")
    end

    def date(value, field)
      Date.strptime(value, "%Y-%m-%d")
    rescue ArgumentError, TypeError
      invalid!("#{field} must be a date")
    end

    def invalid!(message) = raise(InvalidMutation, message)
  end
end
