# ML Studio

**Explore data. Build models. Understand performance.**

ML Studio is an open-source machine learning workspace within the OpenSportsSense ecosystem. It is designed to help students, researchers, coaches, athletes and developers collect, prepare, explore and eventually train, evaluate and deploy machine learning models using sports data and beyond.

[Launch ML Studio](https://aaron-ragsdale.github.io/MLStudio/)

## Current release (v0.1)

The initial release establishes a responsive, light-blue dashboard and local-first project workspace.

- Create and reopen projects.
- Choose numerical/tabular, text, video, audio, or image data. Import multiple files using a file picker or drag and drop. Tabular files support CSV, TSV and JSON record arrays (10 MB preview limit).
- Preview tables with inferred numerical columns, text, images, and browser-supported audio/video. Filter, download and remove datasets.
- Search project, dataset and workspace lists.
- Save projects and dataset metadata locally; imported files are stored in IndexedDB.

In-browser model training, experiment tracking and deployment are not yet implemented. Exported Python notebooks provide a CPU training and evaluation baseline.

## Numerical Data Studio and portable notebooks

Open a tabular dataset to inspect column statistics, missing values, histograms and a Pearson correlation matrix (first 12 numerical columns). Select input features, a target, regression or classification, missing-value treatment, optional standardization, random or row-order splits, and a random seed. Save a preparation recipe without modifying the original dataset.

Export the recipe as JSON or download a self-contained Jupyter notebook (.ipynb) for Google Colab or Kaggle. The notebook embeds the selected dataset and recipe, splits data into training, validation and test partitions, fits preprocessing on training data, trains a CPU random forest baseline, reports evaluation metrics and saves a joblib model. It also contains an optional CUDA availability check. GPU training, automatic cloud synchronization, and checkpoint resumption are not implemented.

Import the notebook manually into Colab or Kaggle. Cloud compute availability and limits depend on the provider and account. The exported notebook contains the full dataset: keep it private and upload only data you are authorized to share. No files are uploaded automatically.

## Planned workspaces

| Workspace | Purpose |
| --- | --- |
| Data Studio | Explore, clean, transform and visualize datasets |
| Annotation | Label images, video, sensor signals and events |
| Vision | Object detection, tracking, pose estimation and action recognition |
| Motion | IMU data, time-series analysis and movement classification |
| Prediction | Regression, classification, clustering and statistical modeling |
| Forecasting | Sports outcomes, probability calibration, historical backtesting and market probability comparisons |
| Multimodal | Synchronize and combine video, audio, sensor and structured data |
| Models and Experiments | Track, compare and evaluate trained models |
| Deployment | Export models for web, desktop and embedded applications |

## Development roadmap

- [x] Dashboard and workspace navigation
- [x] Basic project management and dataset imports
- [x] Initial data profiling, histograms, correlations and preparation recipes
- [x] Portable Colab/Kaggle notebook export
- [ ] Advanced preprocessing and browser-side transformations
- [ ] Browser-based regression and classification
- [x] Reproducible split configuration and execution in exported notebooks
- [ ] Browser-side dataset splitting and training
- [ ] Time-series annotation and sensor model development
- [ ] Computer vision pipelines and model fine-tuning
- [ ] Local Python training engine and optional GPU training
- [ ] Forecasting, calibration and chronological backtesting
- [ ] Multimodal pipelines, model registry and deployment

## Architecture

ML Studio begins as a dependency-free browser application in a single repository. Future modules will share dataset schemas, preprocessing, experiment tracking and model interfaces.

The intended execution architecture supports lightweight browser training and inference, optional local Python backends for advanced workloads, and optional remote GPU training. GitHub Pages hosts the frontend only.

## Getting started

Visit the [web application](https://aaron-ragsdale.github.io/MLStudio/) or clone the repository:

```sh
git clone https://github.com/aaron-ragsdale/MLStudio.git
cd MLStudio
python3 -m http.server 8000
```

Open http://localhost:8000 in a modern browser. No build step is required for the current release.

## Privacy and data ownership

The current prototype processes imported files in the browser, stores file blobs in IndexedDB, and stores project and dataset metadata in localStorage. Older tabular imports remain readable. It does not upload datasets to an external service. Browser storage has size limits and may be cleared; keep copies of original datasets. Storage quotas and media codec support vary by browser. Project export is planned.

## Educational vision

Sports provide a meaningful context for learning computing, statistics, probability and AI. ML Studio aims to make the entire machine learning lifecycle transparent, from defining a problem and preparing data to evaluating errors and understanding uncertainty.

Forecasting tools will emphasize reproducible evaluation and statistical literacy, not guaranteed outcomes or profits.

## OpenSportsSense

ML Studio is part of [OpenSportsSense](https://opensportsense.com/), an ecosystem of accessible hardware and software for measuring, understanding and improving how people play or train.

Existing OpenSportsSense applications remain independent while ML Studio develops shared model and data workflows.

## Project status

Early development. Contributions, feedback and example datasets are welcome.
