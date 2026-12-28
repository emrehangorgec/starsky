<div align="center">

# Starsky

**There are companies that name a star after you for money. Here it's free.**

[<img src="https://raw.githubusercontent.com/emrehangorgec/starsky/starsky/sky.svg" width="100%" alt="A night sky. Every star in it is a star on this repository.">](https://emrehangorgec.github.io/starsky/?repo=emrehangorgec/starsky)

Every dot up there is a person who pressed the star button on this page.

</div>

## Get your star

1. **Press ⭐ at the top.** Within a minute or so you are in the picture. The golden ring marked **you?** is your place.
2. **[Name your star](https://github.com/emrehangorgec/starsky/issues/new?title=Name+my+star&body=Just+press+the+button+below.)** if you like. Just send the issue as it is. A certificate with your user name comes back by itself:

<div align="center">

[<img src="example.svg" width="80%" alt="A star certificate: let it be known that star number 3, the 3rd of 10 in The Rubber Duck, shall from now on be called your-name-here">](https://github.com/emrehangorgec/starsky/issues/new?title=Name+my+star&body=Just+press+the+button+below.)

</div>

## How it works

The first stars form constellations, one after another: a rubber duck, a semicolon, a coffee cup, and thirteen more. When all of them are complete, everybody else becomes the Milky Way. The picture shows the first nine thousand one by one. After that, the count goes on.

A workflow wakes up with every new star and draws the sky again. GitHub may show the old picture for a few minutes more.

**When somebody leaves,** their star becomes a shooting star. Make a wish. (GitHub does not announce it, so the sky looks for itself every few hours. The idea came from a comment on Reddit.)

**Nobody is listed.** GitHub no longer shows the public who starred a repository, and this project does not bring that back. A sky only shows how many there are, and the names of those who asked for it. An issue called `Forget my star` takes your name and your certificate away again.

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
