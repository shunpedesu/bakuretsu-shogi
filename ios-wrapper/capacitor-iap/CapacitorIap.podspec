require 'json'
package = JSON.parse(File.read(File.join(__dir__, 'package.json')))

Pod::Spec.new do |s|
  s.name = 'CapacitorIap'
  s.version = package['version']
  s.summary = package['description']
  s.license = 'MIT'
  s.homepage = 'https://shunpedesu.github.io/'
  s.author = 'Yorimichi Creative'
  s.source = { :git => 'https://shunpedesu.github.io/', :tag => s.version.to_s }
  s.source_files = 'ios/Sources/IapPlugin/*.{swift,h,m}'
  s.ios.deployment_target = '15.0'
  s.dependency 'Capacitor'
  s.swift_version = '5.1'
end
