# 2D Seismic Modelling & Inversion Lab

## Purpose

This browser-side laboratory demonstrates a compact synthetic workflow from a heterogeneous subsurface velocity model to multi-shot acoustic data and an adjoint-state velocity update.

It is an educational numerical experiment, not a production full-waveform inversion (FWI) package and not a field-data interpretation tool.

## Forward problem

The scalar constant-density acoustic pressure equation is

\[
p_{tt} + 2\sigma(x,z)p_t - c(x,z)^2\nabla^2p = s(x,z,t).
\]

The implementation uses:
- a regular 2D Cartesian grid;
- a five-point spatial Laplacian;
- a second-order explicit time update;
- a Ricker wavelet with a compact Gaussian source profile;
- a quadratic sponge damping layer near the model edges;
- multiple near-surface source locations and a line of near-surface receivers.

The time step is selected from the configured maximum velocity and the 2D CFL bound. Receiver samples are stored as time-major shot gathers.

## Inverse problem

The data objective is normalized least squares over all shots and receivers:

\[
J(q)=\frac{1}{2N\,s_d^2}\sum_{shot,r,t}
\left(d_{\mathrm{pred}}-d_{\mathrm{obs}}\right)^2,\qquad q=c^2.
\]

The discrete adjoint is derived from the same finite-difference recurrence used by the forward solver. The gradient is accumulated with respect to squared velocity q = c², then used in a bounded update. A lightly smoothed gradient and backtracking line search are applied; a candidate is accepted only when the multi-shot objective decreases.

The synthetic true model is visible in the interface for teaching and validation. In a real inversion it would be unknown. The starting model is a smooth vertical velocity gradient.

## Validation

Automated tests cover:
- spatially varying velocity presets and grid-aligned acquisition geometry;
- CFL-stable finite forward modelling and shot-gather dimensions;
- the discrete adjoint gradient against a central finite-difference perturbation of q = c²;
- decrease of the multi-shot objective after an inversion iteration;
- session snapshots and gather dimensions.

## Scope and limitations

The current implementation assumes:
- constant density;
- isotropic acoustic propagation;
- known source positions and wavelets;
- fixed acquisition geometry;
- a quadratic sponge boundary, not a perfectly matched layer (PML);
- a synthetic, noise-free benchmark.

It does not include elastic mode conversion, anisotropy, a free-surface boundary, unknown source estimation, attenuation/Q, topography, irregular field geometry, field noise, or a production-grade inversion workflow. The visible velocity values are normalized model units per second rather than calibrated field velocities.

## Source layout

- src/lib/seismic/acoustic2d.ts — finite-difference forward solver, survey generation, discrete adjoint and inversion session.
- src/components/SeismicInversionLab/SeismicInversionLab.tsx — browser interface and shot-gather/model visualizations.
- src/app/lab/seismic-inversion/ — route and styles.
- tests/seismic-acoustic2d.test.ts — numerical and gradient validation.
