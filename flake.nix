{
  description = "Gitagent — A framework-agnostic, git-native standard for defining AI agents";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  };

  outputs = { self, nixpkgs }:
    let
      supportedSystems = [ "x86_64-linux" "aarch64-linux" "x86_64-darwin" "aarch64-darwin" ];
      forAllSystems = nixpkgs.lib.genAttrs supportedSystems;
      nixpkgsFor = forAllSystems (system: import nixpkgs { inherit system; overlays = [ self.overlays.default ]; });
    in
    {
      overlays.default = final: prev: {
        gitagent = final.callPackage ./nix/package.nix { };
      };

      packages = forAllSystems (system: {
        default = nixpkgsFor.${system}.gitagent;
      });

      apps = forAllSystems (system: {
        default = {
          type = "app";
          program = "${self.packages.${system}.default}/bin/gitagent";
        };
      });
      # Note: No devShells here as they are provided separately via devenv.nix
    };
}
