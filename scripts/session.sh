# Source in Bash or zsh from the project root.
mkdir -p .runs
ROOT_URL=https://bytegrad.github.io/alderport
bdata() { npx --yes --package @brightdata/cli@0.4.3 bdata "$@"; }
collector_id() {
  node -e 'const data=JSON.parse(require("fs").readFileSync(".runs/create.json","utf8"));if(!/^c_[a-zA-Z0-9_-]+$/.test(data.collector_id))throw Error("Check collector status and create.json");console.log(data.collector_id)'
}
