<div align="center">

# Starsky

**Star this repository and you become a star in its sky.**

[<img src="https://raw.githubusercontent.com/emrehangorgec/starsky/starsky/sky.svg" width="100%" alt="A night sky. Every star in it is a star on this repository.">](https://emrehangorgec.github.io/starsky/?repo=emrehangorgec/starsky)

There are no stars for decoration up there. Every dot is a person who pressed the button.

[See the sky of any repository](https://emrehangorgec.github.io/starsky/) · [Put a sky on yours](#a-sky-for-your-repository) · [Name your star](https://github.com/emrehangorgec/starsky/issues/new?title=Name+my+star&body=Just+press+the+button+below.)

</div>

## How it works

The golden ring marked **you?** is the next free place. Press ⭐ and it is yours: a workflow wakes up, draws the sky again, and your star falls into place. That takes about a minute, and GitHub may show the old picture for a few minutes more.

The first stars form constellations, one after another. When all of them are complete, everybody else becomes the Milky Way. The picture shows the first nine thousand one by one. After that, the count goes on.

**When somebody leaves,** their star becomes a shooting star. Make a wish. (GitHub does not announce it, so the sky looks for itself every few hours. The idea came from a comment on Reddit.)

**Name your star.** Star registries sell this for money. Here you [open an issue](https://github.com/emrehangorgec/starsky/issues/new?title=Name+my+star&body=Just+press+the+button+below.) and it carries your user name. An issue called `Forget my star` takes the name away again.

**Nobody is listed.** GitHub no longer shows the public who starred a repository, and this project does not bring that back. A sky only shows how many there are, and the names of those who asked for it.

## A sky for your repository

1. Save this as `.github/workflows/sky.yml`:

   ```yaml
   name: Sky
   on:
     watch: { types: [started] }
     issues: { types: [opened] }
     schedule: [{ cron: "17 */3 * * *" }]
     workflow_dispatch:
   permissions: { contents: write, issues: write }
   concurrency: starsky
   jobs:
     draw:
       runs-on: ubuntu-latest
       steps:
         - uses: emrehangorgec/starsky@main
   ```

2. Put the picture in your README, with your own `OWNER/NAME`:

   ```md
   ![Every star is a star](https://raw.githubusercontent.com/OWNER/NAME/starsky/sky.svg)
   ```

3. Open the **Actions** tab and run **Sky** once.

There is no server and nothing to install. The picture lives on a branch called `starsky` in your own repository, which is overwritten each time. If you already have a branch with that name, set another one with `branch:`.

## Draw a constellation

The sky has room. A constellation is a name, a few points and the lines between them in [`constellations.js`](constellations.js). Add yours at the end of the list, run `node --test`, and open a pull request.

## License

[MIT](LICENSE)
