# ML Studio

**Explore data. Build models. Understand performance.**

ML Studio is an open-source machine learning workspace within the OpenSportSense ecosystem. It is designed to help students, researchers, coaches, athletes and developers collect, prepare, explore and train, evaluate and deploy machine learning models using sports data and beyond.

[Launch ML Studio](https://aaron-ragsdale.github.io/MLStudio/)

## Motion training (v0.2)

[Start project 01 · One-finger swipe recognition](https://aaron-ragsdale.github.io/MLStudio/#swipe)

Record three separate sessions in MotionLab using just the right index landmark (pose ID 20), image coordinates and a 600 ms dynamic window. Use six Left, six Right and six Idle examples per session. Vary starting positions and include ordinary movement in Idle. Export and clear each session separately. Import A and B into the guided project, keep B for validation, and freeze the model choice before testing on C in Deploy. Report the number of Idle takes predicted as a swipe alongside macro F1. This is a small within-person pipeline check. Classifier timing excludes camera and landmark extraction.


Open Motion → Try synthetic data → Train 3 models. The example uses three simulated people moving a single landmark left, right or holding still. It checks the workflow only.

### Run a movement study

1. Record labeled takes in [MotionLab](https://github.com/aaron-ragsdale/MotionLab). Export a separate motionlab-dataset-v2 JSON per person per session. Use the same detector settings, coordinate space, landmark selection and window length. Include an idle class when false triggers matter.
2. Reserve fresh people or sessions for final testing. In Motion, add the remaining files, assign pseudonymous participant IDs and globally unique session IDs, review labels and download corrected copies. Use the same participant ID across sessions. The app cannot infer identity or detect every overlapping clip.
3. Choose a validation person for generalization to new people or a validation session for repeat-session performance. Both partitions need every class. All takes in a group stay together. Exact repeats of the selected landmark data with identical timestamps across partitions are rejected.
4. Train nearest centroid, KNN (up to five neighbors) and a 31-tree random forest (seed 42) locally in a worker. Static takes contribute every third usable frame, dynamic takes contribute one trailing window sampled at 30 Hz. Missing points use a zero vector and absence flag. Long static takes contribute more training rows. Each validation take counts once by majority vote, with ties resolved by sorted class order. Models stay fitted on the training partition.
5. Inspect validation errors, macro F1 (mean class F1), model size and classifier timing. Repeat with different groups to check sensitivity. Choosing a model on these scores makes them validation estimates. Use Deploy to evaluate the chosen JSON on an untouched labeled file. Deploy checks input compatibility but cannot verify independent participants. Import the model into MotionLab for live testing. Measure false triggers, missed events and end-to-end latency separately.
6. Models and Experiments reopen runs stored in IndexedDB, including feature vectors, group IDs and filenames. Keep exports private, especially KNN models containing training examples. Raw recordings and edits in Motion last until reload or removal unless downloaded. Browser storage may be cleared. Training is intended for small datasets that fit in memory (up to 20,000 KNN training rows).

### Reproduce and extend

Download Feature data JSON and baseline.py together. With scikit-learn installed, run `python baseline.py features.json` to fit an independent Python forest using the same rows and holdout. Its tree construction differs from the browser implementation. Evaluation JSON omits feature rows. Both reports and features include the split manifest.

Run `node test.mjs` with Node 24 to exercise the workflow. The dependency-free [classifier runtime](runtime.mjs) is pinned to [MotionLab 37befb5](https://github.com/aaron-ragsdale/MotionLab/blob/37befb5d9d33c31175d6cb098652bd20063e8258/controller-runtime.js). Exports use motionlab-classifier-v2. The OpenSportSense SDK temporal worker uses a different model schema. IMU inputs, temporal neural networks and direct SDK export remain future work.

## Data and projects

- Create and reopen projects.
- Choose numerical/tabular, text, video, audio, or image data. Import multiple files using a file picker or drag and drop. Tabular files support CSV, TSV and JSON record arrays (bounded prefix previews above 10 MB).
- Preview tables with inferred numerical columns, text, images, and browser-supported audio/video. Filter, download and remove datasets.
- Search project, dataset and workspace lists.
- Save projects and dataset metadata locally; imported files are stored in IndexedDB.

For tabular projects, exported Python notebooks provide a CPU baseline.

## Numerical Data Studio and portable notebooks

Open a tabular dataset to inspect column statistics, missing values, histograms and a Pearson correlation matrix (first 12 numerical columns). Select input features, a target, regression or classification, missing-value treatment, optional standardization, random or row-order splits, and a random seed. Save a preparation recipe without modifying the original dataset.

Export the recipe as JSON or download a lightweight Jupyter notebook (.ipynb) for Google Colab or Kaggle. The notebook references the original dataset path and embeds the preparation recipe, splits data into training, validation and test partitions, fits preprocessing on training data, trains a CPU random forest baseline, reports evaluation metrics and saves a joblib model. It also contains an optional CUDA availability check. GPU training, automatic cloud synchronization, and checkpoint resumption are not implemented.

Import the notebook manually into Colab or Kaggle. Cloud compute availability and limits depend on the provider and account. The exported notebook does not contain dataset rows. Upload or mount the original dataset separately, and keep dataset paths and data private. No files are uploaded automatically.

## Workspace roadmap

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
- [x] Browser-side group splitting and training for Motion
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

## OpenSportSense

ML Studio is part of [OpenSportSense](https://opensportsense.com/), an ecosystem of accessible hardware and software for measuring, understanding and improving how people play or train.

Existing OpenSportSense applications remain independent while ML Studio develops shared model and data workflows.

## Project status

Early development. Contributions, feedback and example datasets are welcome.

## Large datasets

The fixed 10 MB tabular import cap has been removed. Files are stored in IndexedDB subject to browser quotas. CSV/TSV files above 10 MB receive a bounded prefix preview (up to 2 MiB and 5,000 records); statistics and inferred types are preview-only. Large JSON and Parquet files can be stored but do not have browser previews. Register external references with explicit column names and numeric column names to configure training on Google Drive (Colab), Kaggle input, or runtime paths. Notebook exports reference the dataset instead of embedding its contents; upload or mount the original file separately. The current Python random forest baseline still loads the data into memory and requires adequate runtime RAM. Batch cancellation stops remaining files, not an in-flight IndexedDB transaction. Full streaming statistics, browser Parquet parsing, automatic remote file discovery, GPU training and checkpoint resumption remain planned.

## Python workspace and cloud training

Open Data, select a tabular file and expand Python workspace. Edit `df` and use `print()` for output. Append templates for cleaning, velocity, FFT or MFCCs. Adapt column names, sampling rates and grouping keys first. The MFCC example expects a table of waveform samples from one mono clip. Each Run all starts fresh. Save script persists the editor locally. Separate cells with `# %%` on its own line.

- For feature processing alone, export Python or a Colab/Kaggle notebook in the editor. The output is mlstudio_processed.csv.
- For training, run the script, save a new dataset, then select features, target and split settings on that dataset. Export its training notebook. Choose to replay all recorded scripts against the original file or use the processed CSV directly. Keep your original files. Processing history records scripts, input filenames and dates.
- In Colab, import the notebook and upload the matching data in Files or edit DATA_PATH for Drive. In Kaggle, import the notebook, attach the dataset and edit DATA_PATH. Review every cell before running. Scripts and filenames are included, dataset rows are separate. Use only data approved for the chosen environment.
- For repeated measures, change the tabular notebook split to keep people or sessions together before drawing research conclusions. Fit normalization and other learned transformations on training rows only. The Motion workflow has its own grouped validation.

Browser execution uses Pyodide 0.27.7 from jsDelivr in a dedicated worker for local CSV, TSV and JSON tables up to 10 MiB. Larger files, external references, legacy row storage and Parquet support code export only. Package support, memory and browser storage are limited. Workers keep the interface responsive but do not isolate untrusted code. Review scripts before execution. Python package versions and custom dependencies can differ across environments.

Run `node test-python.mjs` with Python, NumPy, pandas and scikit-learn installed to smoke-test exported cells locally.
