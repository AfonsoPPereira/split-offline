module Sync
  # What changed in a group after a revision, deletions included, in pages.
  class Pull
    PAGE_SIZE = 500

    def self.call(...) = new(...).call

    def initialize(group:, after:, page_size: PAGE_SIZE)
      @group = group
      @after = after
      @page_size = page_size
    end

    # The group's revision is read first. Writers hold the group's lock, so every change up to it
    # is already visible. A row changed after this moment gets a higher revision, for the next pull.
    def call
      current = Group.where(id: @group.id).pick(:revision)
      expenses = page(@group.expenses.includes(:shares), current)
      settlements = page(@group.settlements, current)

      # When a page is full, stop at the revision up to which both lists are complete.
      revision = [ expenses, settlements ].filter_map { |rows| rows.last.revision if rows.size == @page_size }.min || current
      {
        expenses: rows_until(expenses, revision),
        settlements: rows_until(settlements, revision),
        revision:,
        more: revision < current
      }
    end

    private

    def page(scope, current)
      scope.where("revision > ? AND revision <= ?", @after, current).order(:revision).limit(@page_size).to_a
    end

    def rows_until(rows, revision) = rows.take_while { |row| row.revision <= revision }.map(&:as_sync_json)
  end
end
