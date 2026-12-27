namespace :demo do
  desc "Replace the demo accounts and their group with fresh data (run it daily on the public demo)"
  task reset: :environment do
    puts "Demo group ready: #{DemoGroup.reset!.id}"
  end
end
