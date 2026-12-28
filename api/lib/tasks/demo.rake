namespace :demo do
  desc "Replace the demo accounts and their group with fresh data (run it daily on the public demo)"
  task reset: :environment do
    puts "Demo group ready: #{DemoGroup.reset!.id}"
  end

  desc "Reset the demo only if it is missing or older than a day"
  task refresh: :environment do
    DemoGroup.refresh!
  end
end
