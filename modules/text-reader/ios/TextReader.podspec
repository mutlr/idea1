Pod::Spec.new do |s|
  s.name = 'TextReader'
  s.version = '1.0.0'
  s.summary = 'Reads text from a picture on the phone'
  s.author = 'Munchlore'
  s.homepage = 'https://github.com/mutlr/idea1'
  s.license = 'UNLICENSED'
  s.platforms = { :ios => '16.4' }
  s.source = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
end
