#!/usr/bin/env bash
# Offline fallback for compiling and testing the pure-Kotlin engine without network access.
# Uses the Kotlin 2.0.21 compiler and JUnit 4.13.2 jars that ship inside a Gradle 8.14.x
# distribution. CI uses the normal Gradle build (`./gradlew :engine:test`) instead.
# Usage: tools/local_engine_check.sh [GRADLE_HOME]   (default /opt/gradle)
set -euo pipefail
GRADLE_HOME="${1:-/opt/gradle}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
ENGINE="$HERE/android/engine"
OUT="$(mktemp -d)"
trap 'rm -rf "$OUT"' EXIT
L="$GRADLE_HOME/lib"
jar() { ls "$L"/$1 2>/dev/null | head -1; }
STD="$(jar 'kotlin-stdlib-2*.jar')"
CP_COMPILER="$(jar 'kotlin-compiler-embeddable-*.jar'):$STD:$(jar 'kotlin-script-runtime-*.jar'):$(jar 'kotlin-reflect-*.jar'):$(jar 'kotlin-daemon-embeddable-*.jar'):$(jar 'trove4j-*.jar'):$(jar 'annotations-*.jar'):$(jar 'kotlinx-coroutines-core-jvm-*.jar')"
JUNIT="$(jar 'junit-4*.jar'):$(jar 'hamcrest-core-*.jar')"
kotlinc() { java -Xmx1g -cp "$CP_COMPILER" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler -no-stdlib -no-reflect -jvm-target 17 "$@"; }

echo "== compile engine main"
kotlinc -cp "$STD" -d "$OUT/main" $(find "$ENGINE/src/main/kotlin" -name '*.kt')
echo "== compile engine tests"
kotlinc -Xfriend-paths="$OUT/main" -cp "$STD:$JUNIT:$OUT/main" -d "$OUT/test" $(find "$ENGINE/src/test/kotlin" -name '*.kt')
TESTS=$(cd "$OUT/test" && find . -name '*Test.class' | sed 's#^\./##; s#\.class$##; s#/#.#g' | sort)
echo "== run: $TESTS"
(cd "$ENGINE" && java -cp "$STD:$JUNIT:$OUT/main:$OUT/test:$ENGINE/src/test/resources" org.junit.runner.JUnitCore $TESTS)
