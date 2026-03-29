{ buildNpmPackage, typescript, lib, ... }:

buildNpmPackage {
  pname = "gitagent";
  version = "0.1.7";
  src = ../.;

  # To update the hash, run: 
  # nix build .#default
  # and replace the hash with the one from the error message.
  npmDepsHash = "sha256-5grmuY3ztXByeWscv9//16gKctfTuerDlO1RWliUG6s=";

  nativeBuildInputs = [ typescript ];

  buildPhase = ''
    runHook preBuild
    npm run build
    runHook postBuild
  '';

  installPhase = ''
    runHook preInstall
    mkdir -p $out/bin
    cp -r . $out/
    ln -s $out/dist/index.js $out/bin/gitagent
    runHook postInstall
  '';

  meta = with lib; {
    description = "A framework-agnostic, git-native standard for defining AI agents";
    homepage = "https://gitagent.sh";
    license = licenses.mit;
    mainProgram = "gitagent";
    platforms = platforms.all;
  };
}
