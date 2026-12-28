// Copyright (c) 2026 Kirill Prokopenko (websocketlite@outlook.com).
// Sample code under the MIT License: use, copy and change it freely, in any project.
// The WebSocketLite packages it uses have their own license. See LICENSE.txt.

import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.jar.Attributes;
import java.util.jar.JarEntry;
import java.util.jar.JarOutputStream;
import java.util.jar.Manifest;
import java.util.stream.Stream;
import javax.tools.ToolProvider;

/**
 * Builds the samples with the JDK alone: {@code java Build.java}, in this folder. Each program becomes a jar in out/ that
 * finds its libraries in ../Binaries, so {@code java -jar out/GettingStarted.Server.jar} starts it.
 */
public final class Build {
    /** Compiles every sample, or those named on the command line. */
    public static void main(String[] args) throws IOException {
        Path root = Path.of(".").toAbsolutePath().normalize();
        Path binaries = root.resolveSibling("Binaries");
        if (!Files.isDirectory(binaries) || !Files.isDirectory(root.resolve("GettingStarted"))) {
            throw new IllegalStateException("Run it in the folder Java/Source.");
        }
        List<String> libraries;
        try (Stream<Path> files = Files.list(binaries)) {
            libraries = files.map(file -> file.getFileName().toString()).filter(name -> name.endsWith(".jar")).sorted().toList();
        }
        for (String sample : args.length > 0 ? args : new String[] {"GettingStarted", "TradingDesk"}) {
            Path source = root.resolve(sample);
            Path classes = root.resolve("out/classes").resolve(sample);
            clear(classes);
            compile(root.resolve("Common"), source, classes, binaries, libraries);
            for (Path program : find(source, "Program.java")) {
                // .../WebSocketLite.Examples.<Sample>.<Project>/<package>/Program.java
                Path project = source.resolve(source.relativize(program).getName(0));
                String type = project.relativize(program).toString().replace(program.getFileSystem().getSeparator(), ".").replaceAll("\\.java$", "");
                pack(root.resolve("out"), project.getFileName().toString().replace("WebSocketLite.Examples.", ""), type, classes, libraries);
            }
        }
    }

    /** Runs the compiler over one sample and what the samples have in common. */
    private static void compile(Path common, Path source, Path classes, Path binaries, List<String> libraries) throws IOException {
        var arguments = new ArrayList<>(List.of("--release", "21", "-encoding", "UTF-8", "-d", classes.toString(), "-cp",
            String.join(java.io.File.pathSeparator, libraries.stream().map(name -> binaries.resolve(name).toString()).toList())));
        for (Path folder : List.of(common, source)) {
            for (Path file : find(folder, ".java")) {
                arguments.add(file.toString());
            }
        }
        var compiler = ToolProvider.getSystemJavaCompiler();
        if (compiler == null) {
            throw new IllegalStateException("This needs a JDK (21 or later), not only a Java runtime.");
        }
        if (compiler.run(null, null, null, arguments.toArray(String[]::new)) != 0) {
            System.exit(1);
        }
    }

    /** Writes a jar that starts one program; its libraries are named relative to it. */
    private static void pack(Path out, String name, String type, Path classes, List<String> libraries) throws IOException {
        var manifest = new Manifest();
        Attributes attributes = manifest.getMainAttributes();
        attributes.put(Attributes.Name.MANIFEST_VERSION, "1.0");
        attributes.put(Attributes.Name.MAIN_CLASS, type);
        attributes.put(Attributes.Name.CLASS_PATH, String.join(" ", libraries.stream().map(library -> "../../Binaries/" + library).toList()));
        // zstd, Brotli and SQLite come with native code; newer JDKs warn about it without this line.
        attributes.putValue("Enable-Native-Access", "ALL-UNNAMED");
        Path jar = out.resolve(name + ".jar");
        try (OutputStream file = Files.newOutputStream(jar); var target = new JarOutputStream(file, manifest)) {
            for (Path compiled : find(classes, ".class")) {
                target.putNextEntry(new JarEntry(classes.relativize(compiled).toString().replace('\\', '/')));
                Files.copy(compiled, target);
                target.closeEntry();
            }
        }
        System.out.println("out/" + jar.getFileName());
    }

    /** The files under a folder whose names end like this. */
    private static List<Path> find(Path folder, String end) throws IOException {
        try (Stream<Path> files = Files.walk(folder)) {
            return files.filter(file -> file.getFileName().toString().endsWith(end)).sorted().toList();
        }
    }

    /** Empties a folder of an earlier build. */
    private static void clear(Path folder) throws IOException {
        if (Files.exists(folder)) {
            try (Stream<Path> files = Files.walk(folder)) {
                files.sorted(Comparator.reverseOrder()).forEach(Build::delete);
            }
        }
        Files.createDirectories(folder);
    }

    /** Deletes one file. */
    private static void delete(Path file) {
        try {
            Files.delete(file);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
