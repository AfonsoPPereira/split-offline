module Sync
  # Compares an edit with what others changed since the version it was based on.
  class ExpenseEdit
    attr_reader :mergeable, :conflicts

    def initialize(expense, changes, base_version)
      @mergeable = {}
      @conflicts = []

      Expense::FIELD_GROUPS.each do |group, attributes|
        values = changes.slice(*attributes)
        next if values.empty? || values == current_values(expense, attributes) # Both want the same.

        if expense.field_versions.fetch(group, 1) > base_version
          @conflicts << group
        else
          @mergeable.merge!(values)
        end
      end
    end

    private

    def current_values(expense, attributes)
      attributes.index_with { |name| name == "shares" ? expense.shares_by_user : expense.public_send(name) }
    end
  end
end
