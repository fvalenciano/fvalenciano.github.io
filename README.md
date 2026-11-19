# fvalenciano.github.io

Personal website of Fernando Valenciano (IAC). Plain static files, no build step:
GitHub Actions publishes the repository as it is (`.github/workflows/deploy.yml`).

- `index.html`: the whole site (home, research, dwarfs, gamma rays, CV, projects, stories, labs)
- `assets/crdata.js`: Fermi-LAT data for the CR Break Lab, loaded only when the lab is opened
- `assets/dmlab.html`: the Dark Matter Lab, shown in an iframe
- `assets/gamma_moll.webp`: 15-year Fermi-LAT all-sky map (NASA/DOE/Fermi LAT Collaboration)
- `assets/img/`: figures of the stories

To try it locally: `python3 -m http.server` in this folder and open http://localhost:8000.
