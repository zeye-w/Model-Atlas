export type ModelStructureKind =
  | "linear" | "neighbors" | "tree" | "network" | "cnn" | "transformer"
  | "diffusion" | "pinn" | "adaboost" | "gradient-boosting"
  | "random-forest" | "catboost" | "rbf-network" | "rbf-svm";

export interface ModelStructureSpec {
  kind: ModelStructureKind;
  eyebrow: string;
  summary: string;
  stageDetails: string[];
}

/** Conceptual structure maps; these are not screenshots of trained weights. */
export const modelStructureSpecs: Record<string, ModelStructureSpec> = {
  "linear-regression": {
    kind: "linear", eyebrow: "LINEAR MAPPING",
    summary: "Features are multiplied by coefficients, combined with an intercept, and mapped to a continuous prediction.",
    stageDetails: [
      "A sample is represented by an input feature vector. Each feature is paired with a coefficient.",
      "Each coefficient scales the contribution of its corresponding feature. Feature scaling affects coefficient magnitude and optimization.",
      "The weighted contributions are summed and shifted by the intercept to produce the prediction.",
      "The prediction is compared with the observed target through a loss such as mean squared error.",
      "An optimizer updates coefficients and intercept to reduce the objective on the training data.",
    ],
  },
  knn: {
    kind: "neighbors", eyebrow: "LOCAL NEIGHBOURHOOD",
    summary: "A query is positioned in feature space, its nearest stored examples are selected, and their labels are aggregated.",
    stageDetails: [
      "KNN retains labelled examples instead of learning a global parametric decision function.",
      "A new query point is placed in the same feature space. Features should be scaled when their units differ.",
      "A distance metric measures how far the query is from each stored example.",
      "The K smallest distances define the local neighbourhood. K controls the locality of the estimate.",
      "Classification uses a vote; regression commonly averages or distance-weights neighbouring targets.",
    ],
  },
  "decision-tree": {
    kind: "tree", eyebrow: "RECURSIVE PARTITIONING",
    summary: "A sequence of feature tests recursively partitions the feature space until a leaf produces a prediction.",
    stageDetails: [
      "The root contains the current training subset before any split.",
      "Candidate features and thresholds are scored using an impurity or loss criterion.",
      "The selected condition partitions observations into child subsets.",
      "The procedure repeats recursively, subject to depth, sample and pruning constraints.",
      "A new observation follows the conditions to a leaf, which returns a class or numeric estimate.",
    ],
  },
  mlp: {
    kind: "network", eyebrow: "DENSE FEED-FORWARD NETWORK",
    summary: "Signals pass through fully connected layers; nonlinear activations allow the network to learn complex mappings.",
    stageDetails: [
      "Input features are represented as a vector and supplied to the first layer.",
      "Each dense layer computes an affine transformation using a weight matrix and bias vector.",
      "A nonlinear activation transforms pre-activation values. Without nonlinearities, stacked dense layers collapse to one linear map.",
      "The output layer maps the final hidden representation to logits, probabilities or a regression value.",
      "Backpropagation computes gradients through the network; an optimizer updates weights and biases.",
    ],
  },
  cnn: {
    kind: "cnn", eyebrow: "LOCAL FEATURE EXTRACTION",
    summary: "Shared convolution filters detect local patterns, feature maps are downsampled, and a prediction head combines learned features.",
    stageDetails: [
      "An image or spatial tensor is represented as a grid of input values and channels.",
      "A small learned kernel slides across local receptive fields and computes weighted sums.",
      "Nonlinear feature maps respond to patterns such as edges, textures and higher-level motifs.",
      "Pooling or strided operations reduce spatial resolution while retaining salient responses.",
      "A task-specific head combines the extracted representation to produce the final prediction.",
    ],
  },
  transformer: {
    kind: "transformer", eyebrow: "SELF-ATTENTION",
    summary: "Token embeddings are projected into queries, keys and values; attention mixes contextual information before feed-forward processing.",
    stageDetails: [
      "Tokens are embedded into vectors and combined with positional information.",
      "Learned projections create query, key and value representations for each token.",
      "Scaled query-key similarities produce attention weights; the weights mix value vectors across positions.",
      "A position-wise feed-forward network transforms each contextual token representation.",
      "Residual connections and normalization stabilize repeated blocks before the output head.",
    ],
  },
  diffusion: {
    kind: "diffusion", eyebrow: "FORWARD NOISING · REVERSE GENERATION",
    summary: "A forward process gradually corrupts data with noise; a learned denoiser reverses the process step by step.",
    stageDetails: [
      "The forward process starts from a data sample drawn from the training distribution.",
      "A noise schedule defines how much Gaussian noise is added at each time step.",
      "A time-conditioned denoiser learns to predict noise or an equivalent target from the noisy sample.",
      "Sampling repeatedly applies the learned reverse transition, gradually removing noise.",
      "The final reverse step produces a generated sample. The visual sequence is schematic, not a sampled image.",
    ],
  },
  pinn: {
    kind: "pinn", eyebrow: "PHYSICS-INFORMED LEARNING",
    summary: "A neural field approximates the solution; automatic differentiation supplies equation residuals that join data and boundary losses.",
    stageDetails: [
      "Coordinates and physical parameters are supplied as the network input.",
      "A neural function approximator predicts the unknown field, such as pressure, temperature or displacement.",
      "Automatic differentiation computes derivatives of the predicted field with respect to input coordinates.",
      "The governing PDE residual and boundary or initial-condition residuals quantify physical inconsistency.",
      "A composite objective balances data mismatch, equation residuals and boundary constraints.",
    ],
  },
  adaboost: {
    kind: "adaboost", eyebrow: "SEQUENTIAL REWEIGHTING",
    summary: "Weak learners are fitted in sequence; misclassified samples receive more weight and learner votes are confidence-weighted.",
    stageDetails: [
      "Training begins with a normalized weight for every sample.",
      "A weak learner, often a shallow tree, is fitted using the current sample weights.",
      "Its weighted error measures how much emphasis it places on incorrectly classified observations.",
      "The learner receives a vote weight related to its error; more accurate learners receive stronger influence.",
      "The sample distribution is updated to emphasize difficult observations for the next learner.",
      "The final classifier combines weak learners through a weighted vote.",
    ],
  },
  "gradient-boosting": {
    kind: "gradient-boosting", eyebrow: "ADDITIVE RESIDUAL FITTING",
    summary: "Each new tree fits the current loss gradient, and its scaled prediction is added to the ensemble.",
    stageDetails: [
      "A simple constant initializes the ensemble prediction.",
      "The current model's negative gradients identify the direction that most reduces the loss.",
      "A regression tree approximates those residuals or pseudo-residuals.",
      "The tree contribution is scaled by the learning rate before being added to the current prediction.",
      "The process repeats, building an additive model of successive corrections.",
    ],
  },
  "random-forest": {
    kind: "random-forest", eyebrow: "PARALLEL TREE ENSEMBLE",
    summary: "Many trees are trained on bootstrap samples with randomized feature subsets; their predictions are aggregated.",
    stageDetails: [
      "Each tree receives a bootstrap sample drawn with replacement from the training data.",
      "At each split, a randomized subset of features is considered to decorrelate trees.",
      "The procedure grows many trees independently, creating a diverse ensemble.",
      "Classification aggregates votes; regression averages predictions across trees.",
    ],
  },
  catboost: {
    kind: "catboost", eyebrow: "ORDERED BOOSTING · SYMMETRIC TREES",
    summary: "Ordered statistics encode categorical features, while symmetric trees and boosting stages build an additive predictor.",
    stageDetails: [
      "Categorical features are transformed using ordered target statistics to reduce target leakage.",
      "The current ensemble computes residuals or gradients for the next boosting step.",
      "A symmetric tree applies the same split condition at every node of a given depth.",
      "Regularized leaf values define the contribution of each terminal region.",
      "The scaled tree is added to the ensemble and the process repeats.",
    ],
  },
  "rbf-network": {
    kind: "rbf-network", eyebrow: "RADIAL BASIS ACTIVATION",
    summary: "Each hidden unit measures distance to a centre, converts it to a Gaussian response, and contributes to a weighted output.",
    stageDetails: [
      "The input vector is positioned in the feature space.",
      "Each radial unit has a centre; Euclidean distance measures how close the input is to that centre.",
      "A Gaussian basis function converts distance into a localized activation between zero and one.",
      "The hidden activations are combined through learned output weights and a bias.",
      "Output weights can be estimated by least squares or regularized variants after centres and widths are selected.",
    ],
  },
  "rbf-svm": {
    kind: "rbf-svm", eyebrow: "KERNEL MAXIMUM MARGIN",
    summary: "A Gaussian kernel measures pairwise similarity; SMO finds support vectors that define a nonlinear maximum-margin boundary.",
    stageDetails: [
      "Training examples are represented by feature vectors with binary class labels.",
      "The Gaussian RBF kernel evaluates similarity between pairs without explicitly constructing the transformed feature space.",
      "The soft-margin dual objective balances margin width against violations through the penalty C.",
      "Sequential Minimal Optimization updates pairs of Lagrange multipliers while preserving the equality constraint.",
      "Only support vectors contribute to the final decision function and nonlinear boundary.",
    ],
  },
};

export function getModelStructureSpec(slug: string): ModelStructureSpec | undefined {
  return modelStructureSpecs[slug];
}
