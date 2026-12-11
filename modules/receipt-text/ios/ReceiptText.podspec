Pod::Spec.new do |s|
  s.name = 'ReceiptText'
  s.version = '1.0.0'
  s.summary = 'On-device receipt recognition for SplitSubs'
  s.description = 'Reads local receipt images using Apple Vision. Images are not uploaded.'
  s.license = { :type => 'Proprietary' }
  s.author = 'SplitSubs'
  s.homepage = 'https://expo.dev'
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.source = { :git => 'https://github.com/expo/expo.git' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'Vision', 'ImageIO'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES', 'SWIFT_COMPILATION_MODE' => 'wholemodule' }
  s.source_files = '**/*.{h,m,swift}'
end
