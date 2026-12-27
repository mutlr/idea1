# ML Kit starts these by name. Without this, the release build removes their constructors and reading fails.
-keep class * implements com.google.firebase.components.ComponentRegistrar { <init>(); }
