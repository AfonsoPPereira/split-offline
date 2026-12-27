module Sync
  # Applies a device's outbox, in order. Sending the same batch again changes nothing
  # and gives the same answers, so a device can always retry after a lost connection.
  class Push
    MAX_MUTATIONS = 100

    def self.call(...) = new(...).call

    def initialize(group:, user:, mutations:)
      @group = group
      @user = user
      @mutations = mutations
    end

    # The lock makes revisions visible in order: a device can never see revision 8
    # while 7 is still being written by someone else.
    def call
      changed = false
      results = @group.with_lock do
        @mutations.map { |data| process(data) }.tap do
          changed = @group.changed?
          @group.save!
        end
      end
      # After the commit: a device that pulls at once must find the change.
      ChangesChannel.announce(@group) if changed
      results
    end

    private

    def process(data)
      mutation = Mutation.new(data)
      processed = ProcessedMutation.find_by(mutation_id: mutation.id)
      result = processed ? previous_result(processed) : remember(mutation, apply(mutation))
      { "mutation_id" => mutation.id, **result, **current_record(mutation, result) }
    rescue InvalidMutation => error
      { "mutation_id" => (data["mutation_id"] if data.is_a?(Hash)), **rejected(error.message) }
    end

    # The device already shows its own change. When that is refused, it needs the real state back.
    # Read now instead of stored with the result, so that a late retry does not get an old copy.
    def current_record(mutation, result)
      return {} if result["status"] == "applied" || !mutation.valid?

      { "record" => records(mutation).find_by(id: mutation.record_id)&.as_sync_json }
    end

    def previous_result(processed)
      return processed.result if processed.group_id == @group.id && processed.user_id == @user.id

      rejected("mutation_id was already used")
    end

    def remember(mutation, result)
      ProcessedMutation.create!(mutation_id: mutation.id, group: @group, user: @user, result:)
      result
    end

    # A savepoint: a rejected mutation leaves nothing behind and does not stop the others.
    def apply(mutation)
      revision = @group.revision
      ApplicationRecord.transaction(requires_new: true) do
        raise InvalidMutation, mutation.error unless mutation.valid?

        perform(mutation)
      end
    rescue InvalidMutation => error
      @group.revision = revision
      rejected(error.message)
    rescue ActiveRecord::RecordInvalid => error
      @group.revision = revision
      rejected(error.record.errors.full_messages.to_sentence)
    rescue ActiveRecord::RecordNotUnique
      @group.revision = revision
      rejected("record_id was already used")
    end

    def perform(mutation)
      case mutation.action
      when "create" then create(mutation)
      when "update" then update(mutation)
      when "delete" then destroy(mutation)
      end
    end

    def create(mutation)
      # Not built through the association: @group.save! would then save rejected records too.
      record = records(mutation).klass.new(id: mutation.record_id, group_id: @group.id)
      write(record, mutation.changes)
    end

    def update(mutation)
      record = find(mutation)
      raise InvalidMutation, "base_version is newer than the record" if mutation.base_version > record.version
      return conflict([ "deleted" ]) if record.deleted?

      edit = ExpenseEdit.new(record, mutation.changes, mutation.base_version)
      # Fields without a conflict are saved even when others wait for the user's decision.
      write(record, edit.mergeable) if edit.mergeable.any?
      edit.conflicts.any? ? conflict(edit.conflicts) : applied(record)
    end

    # Delete wins over an edit that this person has not seen: the editor can restore it.
    # Deleting twice is not an error: both people wanted the same thing.
    def destroy(mutation)
      record = find(mutation)
      record.deleted? ? applied(record) : write(record, deleted_at: Time.current)
    end

    def write(record, changes)
      attributes = changes.to_h.transform_keys(&:to_s)
      attributes["shares_by_user"] = attributes.delete("shares") if attributes.key?("shares")
      record.assign_attributes(attributes)
      record.version += 1 if record.persisted?
      record.track_field_versions(changes.keys.map(&:to_s)) if record.is_a?(Expense)
      record.revision = @group.revision += 1
      record.save!
      applied(record)
    end

    def find(mutation)
      records(mutation).find_by(id: mutation.record_id) or raise InvalidMutation, "the record does not exist"
    end

    def records(mutation) = mutation.record_type == "expense" ? @group.expenses : @group.settlements

    def conflict(fields) = { "status" => "conflict", "fields" => fields }
    def applied(record) = { "status" => "applied", "version" => record.version }
    def rejected(message) = { "status" => "rejected", "error" => message }
  end
end
