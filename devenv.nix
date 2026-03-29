{ pkgs, ... }: {
  # Enable Javascript & TypeScript support
  languages.javascript = {
    enable = true;
    package = pkgs.nodejs_22;
    npm.enable = true;
  };
  languages.typescript.enable = true;

  # Scripts to help developers
  scripts.build.exec = "npm run build";
  scripts.dev.exec = "npm run dev";
  scripts.test.exec = "npm run test";

  # Welcome message when entering the shell
  enterShell = ''
    echo "========================================================="
    echo "⚡ Gitagent Development Environment"
    echo "========================================================="
    echo "Run 'build' to build the project"
    echo "Run 'dev' to start building in watch mode"
    echo "Run 'test' to run tests"
    echo "========================================================="
  '';
}
