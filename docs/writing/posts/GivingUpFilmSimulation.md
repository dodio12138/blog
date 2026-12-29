---
draft: false
date: 2026-12-29
title: "Why I Finally Gave Up on Film Simulation"
slug: why-i-gave-up-on-film-simulation
translation: GivingUpFilmSimulationZH.md
categories:
  - essays
tags:
  - photography
  - simulation
  - Camera Roll Challenge
---

A while ago, I set out to build a camera that would simulate film as faithfully as possible, starting from the physics.

<!-- more -->

The idea was simple. Film forms an image according to known physical and chemical laws. Describe those laws precisely enough, get the parameters right, bring enough computing power, and in theory you can recreate a real photograph on film in the digital world.

I hoped that one day I could stand in one spot with a digital camera and a film camera loaded with Kodak Gold 200, press both shutters at the same exposure and end up with two photographs I could barely tell apart.

So AI and I dived into technical literature that film manufacturers had published decades ago: how emulsions are layered, which light the dyes absorb, how inhibitors diffuse during development. We digitised the curves printed in those manuals and set about getting the whole process to run on a phone’s GPU.

Later we even dug out the manufacturers’ patents, searching the intricate chemical structures and experimental data for clues to how emulsion sublayers of different speeds each respond to light.

The deeper we went, the more I realised that film simulation was far more complicated than I had imagined.

Far more interesting, too.

In the end, though, I gave up on my original goal.

---

## 1. What Film Does

For a long time, I thought about film simulation much as most people do.

Tweak the colours, pull back the highlights, lift the blacks a little. Add some grain, vignetting and red halation. If you’re feeling particularly meticulous, throw in a lookup table made from real film.

That ought to give you a photograph that looks pretty convincingly like film.

Then I started looking into how film actually forms an image.

A colour negative is a remarkably complex chemical system in miniature.

Packed into a coating just a few tens of micrometres thick are emulsion layers sensitive to different wavelengths, filter layers, interlayers and silver salt crystals of varying photographic speeds.

As light passes through the lens and falls on the film, photons interact with silver halide crystals to form a latent image. During development, chemical reactions in the exposed regions produce dyes with the help of colour couplers.

The red-sensitive layer forms cyan dye, the green-sensitive layer magenta dye and the blue-sensitive layer yellow dye.

Bleaching and fixing remove the silver, leaving a negative colour image made of dyes.

We still don’t have what we usually think of as the photograph.

Light has to pass through the negative again and fall on photographic paper, which goes through its own cycle of exposure and development. Alternatively, a scanner converts the negative into a digital image using another light source, another sensor and another colour processing system.

In broad strokes, the sequence looks like this.

$$
\text{Scene spectrum}\rightarrow\text{Lens}\rightarrow\text{Emulsion exposure}\rightarrow\text{Development}
$$

$$
\rightarrow\text{Dye density}\rightarrow\text{Negative}\rightarrow\text{Print or scan}\rightarrow\text{Photograph}
$$

Every step changes the final image.

Take the familiar way highlights roll off on film. Much of it comes from the nonlinear response of the photographic material to exposure.

Plot optical density on the vertical axis against the logarithm of exposure on the horizontal axis and you get the classic H-D curve, or Hurter–Driffield curve.

$$
D=f(\log_{10}H)
$$

Here $H$ is exposure and $D$ is optical density.

The curve has a toe, a roughly straight section and a shoulder.

The response builds gradually in the shadows. Contrast holds fairly steady through the midtones. As exposure increases further, density rises more and more slowly.

Consider the local slope of that curve.

$$
\gamma(H)=\frac{dD}{d\log_{10}H}
$$

We can see that the contrast of the film itself varies with exposure.

On colour film, the curves for the different emulsion layers don’t quite coincide.

$$
D_R=f_R(\log H_R)
$$

$$
D_G=f_G(\log H_G)
$$

$$
D_B=f_B(\log H_B)
$$

So a change in exposure brings changes in brightness, saturation and hue all at once.

That’s one reason the same roll of film can take on such different characters when underexposed, exposed normally or overexposed.

The same goes for grain.

Grain is a statistical consequence of the microscopic structure of the photographic material and the reactions that take place during development. Its size, density, spatial distribution and correlations across colours can all vary with exposure.

Chemicals released as one area develops can even diffuse into neighbouring areas, changing local contrast and the way edges look.

The more I learnt about all this, the more I felt that describing an entire film stock with a single three-dimensional colour lookup table was selling it a little short.

So I decided to build my own image formation model.

---

## 2. A Darkroom in a Phone

AI and I started collecting technical publications from Kodak, Fujifilm and other manufacturers.

These included characteristic curves, spectral sensitivities, spectral dye densities, modulation transfer functions and granularity measurements.

Some of the documents were very old. The curves appeared in low-resolution PDFs, so I had to work out the axes afresh, extract the data, get everything into consistent units and then interpolate.

As the project grew, we assembled reference material for thirty film stocks and began trying to reconstruct how each formed an image.

For the spectral calculations, we sampled the visible spectrum from 380 to 780 nanometres at 5-nanometre intervals, giving us 81 samples.

We can approximate the effective exposure received by each emulsion layer as follows.

$$
H_i(x,y)=\int_0^T\int_{\lambda}L(x,y,\lambda,t)S_i(\lambda)\,d\lambda\,dt
$$

Here $L$ is the spectral irradiance reaching the film plane, $S_i$ is the spectral sensitivity of the layer and $T$ is the exposure time.

Once we have the exposure for each layer, we use the characteristic curves to calculate dye densities and bring in spatial effects such as interlayer inhibition, grain and light scattering.

There’s an interesting complication here.

Real cyan, magenta and yellow dyes are imperfect. A cyan dye absorbs red light, but it may also absorb some green and blue.

So we need to describe the optical density of the entire negative at each wavelength.

$$
D(\lambda)=D_{\mathrm{base}}(\lambda)+\sum_{i=1}^{3}a_i d_i(\lambda)
$$

Here $a_i$ is the relative amount of each dye formed, and $d_i(\lambda)$ is the corresponding spectral density curve.

We then use the relationship between optical density and transmittance,

$$
D=\log_{10}\frac{I_0}{I}
$$

which gives us

$$
T(\lambda)=10^{-D(\lambda)}
$$

We now have a virtual colour negative.

Next, we shine light from a virtual enlarger through it onto virtual photographic paper.

$$
H_j^{\mathrm{paper}}=\int_\lambda L_{\mathrm{lamp}}(\lambda)T(\lambda)S_j^{\mathrm{paper}}(\lambda)\,d\lambda
$$

The paper goes through its own cycle of exposure, development and dye formation, finally giving us colours the human eye can see.

To get all this running on a phone, we precomputed some of the more expensive spectral integrals and stored the results in lookup tables. We left the stages that depend on neighbouring pixels, including development, grain and halation, to run on the device as it processes each image.

We also started studying emulsion sublayers of different speeds, trying to understand how the combined response of fast and slow emulsions gives rise to characteristic patterns of exposure latitude and grain.

Later we added the spatial frequency response of lenses, field curvature, flare, soft focus and the ways different scanners form an image.

Little by little, the project began to resemble a digital darkroom.

We even found ourselves debating what to do with the digits a date back imprints on a photograph. Should we draw them onto the finished picture, or expose them onto the virtual negative as light and let them develop along with the image around them?

As an engineering problem, it was fascinating.

With every problem I solved, I felt a little closer to real film.

Then one day I finally gave some thought to a question I’d been overlooking all along.

Suppose every physical process in our model was correct and every parameter perfectly accurate. Could we really take a digital photograph and recover the picture the film camera would have taken at that moment?

To give the idea every chance, let’s assume from here on that all our inputs are linear RAW data with no additional image processing. We know the sensor response, black level, exposure time and gain. We’ll set numerical precision errors aside, too.

Even then, the problem remains.

---

## 3. The Information We Lose

Light in the real world has a continuous spectral distribution.

A red flower, a piece of red cloth and a red neon light might look much the same colour to us, yet the spectra they reflect or emit can be radically different.

An ordinary digital camera captures very little of that spectral information through its colour filter array.

In an idealised case where we have all three RGB channels at every point in the image, we can write the sensor responses as

$$
R=\int L(\lambda)S_R(\lambda)d\lambda
$$

$$
G=\int L(\lambda)S_G(\lambda)d\lambda
$$

$$
B=\int L(\lambda)S_B(\lambda)d\lambda
$$

Using our 81 spectral samples, we can express the whole process as a simple matrix multiplication.

$$
\mathbf c=\mathbf S\mathbf l
$$

The dimensions are

$$
\mathbf l\in\mathbb R^{81}
$$

$$
\mathbf S\in\mathbb R^{3\times81}
$$

$$
\mathbf c\in\mathbb R^3
$$

Mathematically, we’re trying to recover 81 unknowns from three observations.

Even if the sensor’s three channels are linearly independent, the rank–nullity theorem tells us that

$$
\dim(\ker \mathbf S)=81-\operatorname{rank}(\mathbf S)\geq78
$$

So there can be a nonzero change in the spectrum $\Delta\mathbf l$ for which

$$
\mathbf S\Delta\mathbf l=0
$$

Two different spectra,

$$
\mathbf l_1
$$

$$
\mathbf l_2=\mathbf l_1+\Delta\mathbf l
$$

can therefore produce exactly the same response on a digital sensor.

$$
\mathbf S\mathbf l_1=\mathbf S\mathbf l_2
$$

Yet if the spectral sensitivity matrix of the film is $\mathbf F$, we may find that

$$
\mathbf F\mathbf l_1\neq\mathbf F\mathbf l_2
$$

This is one way metamerism crops up in film simulation.

Take a simple example.

Suppose a piece of red cloth in sunlight and a display made of narrowband LEDs happen to produce exactly the same RAW response on a particular digital camera.

On Gold 200, they might come out as two different reds.

Now I hand those two identical sets of sensor readings to a perfect film simulator.

Which red should it give me?

We don’t even need to insist on recovering the entire spectrum.

Suppose all we care about is how the film responds to the light. Can we find a mapping $g$ such that

$$
g(\mathbf S\mathbf l)=\mathbf F\mathbf l
$$

for every possible incident spectrum?

In this linear measurement model, the following condition is both necessary and sufficient.

$$
\ker(\mathbf S)\subseteq\ker(\mathbf F)
$$

Equivalently,

$$
\operatorname{row}(\mathbf F)\subseteq\operatorname{row}(\mathbf S)
$$

In other words, we must be able to express every spectral response the film needs as a linear combination of the digital sensor’s spectral responses.

Ordinary digital sensors generally don’t meet that condition across different film stocks.

I find this one of the most disappointing things about the whole problem, and one of the most fascinating.

Call the information captured by the digital camera $X$ and the ideal response of the target film to the scene $Y$. When the observations are ambiguous and the corresponding scenes occur with nonzero probability, even the best possible predictor may face an irreducible lower bound on mean squared error.

$$
\min_g\mathbb E\left[\|Y-g(X)\|^2\right]=\mathbb E\left[\operatorname{tr}\big(\operatorname{Cov}(Y\mid X)\big)\right]
$$

As long as there’s still uncertainty about the film response given the same digital observation, that error won’t go away.

Increasing the number of spectral samples from 81 to 401 won’t solve it. Neither will switching from single to double precision.

Of course, we can draw on the statistics of natural spectra, the surrounding scene, what an object is and the kind of light illuminating it. We can even use a neural network to infer a very plausible spectral distribution.

But an inference is still an inference.

In some cases, that piece of information about the world was irretrievably lost the instant the digital sensor took its measurement.

### What RAW can’t see

We often think of RAW as the original data.

In the context of digital photography, that’s perfectly fair.

Viewed across the whole physical imaging system, though, RAW is what we have after light has passed through a lens, filters and microlenses, undergone photoelectric conversion and been sampled electronically.

Quite a lot has already been filtered out by the time light from the world reaches a RAW file.

### Finite photons

For a start, measuring light involves chance.

Under common models of illumination, the number of photoelectrons collected by an ideal photodetector approximately follows a Poisson distribution.

$$
N\sim\operatorname{Poisson}(\mu)
$$

Its expected value and variance are

$$
\mathbb E[N]=\mu
$$

$$
\operatorname{Var}(N)=\mu
$$

The signal-to-noise ratio at the photon shot noise limit is therefore

$$
\mathrm{SNR}=\sqrt{\mu}
$$

If a pixel collects an average of just 100 usable photoelectrons during an exposure, the standard deviation is about 10.

If the mean is only 4, the standard deviation is 2.

Even with an ideal sensor entirely free of electronic read noise, a single exposure can’t tell us the exact underlying mean light intensity.

Especially in the shadows.

By the time we come to simulate film grain, the input RAW data already carries a random pattern of its own, produced by the digital sensor.

If we add film grain directly on top, we may end up keeping the noise of both imaging media.

If we denoise first, we have to decide whether a small change in brightness comes from photon statistics, sensor noise or actual texture in the scene.

That’s an estimation problem in its own right.

### Electrons that spilled over

Another problem comes from the finite full-well capacity of a sensor.

Each photosite can hold only so many electrons. A rough model of the measurement looks like this.

$$
X=Q\left(g\cdot\min(N,N_{\mathrm{FWC}})+n_{\mathrm{read}}\right)
$$

Here $N_{\mathrm{FWC}}$ is the full-well capacity, $g$ is the gain and $Q$ represents quantisation.

Imagine three lights on a street at night, each ten times brighter than the last.

Suppose they would generate the following numbers of photoelectrons.

$$
10^5,\quad10^6,\quad10^7
$$

The sensor has a full-well capacity of just 50,000 electrons.

Ignoring other errors, the recorded counts might all be the same.

$$
50000,\quad50000,\quad50000
$$

Even 16-bit RAW or floating-point storage can’t bring back the light we never measured.

On film, though, those differences in light energy could still affect scattering in the emulsion, reflections from the film base and the extra exposure received by the surrounding area.

We might approximate halation as a wavelength-dependent process of spatial diffusion.

$$
H_{\mathrm{halo}}(x,y,\lambda)=\iint K_\lambda(x-u,y-v)H(u,v,\lambda)\,du\,dv
$$

Even if I know the diffusion kernel $K_\lambda$ perfectly, I still need to know how much energy the light source originally supplied.

A saturated RAW pixel can only tell me it was at least this bright.

How much brighter? It no longer knows.

Film, of course, has its own saturation point, sensitivity limits and finite dynamic range. The two materials lose information at different points and in different ways.

### Lost detail

Even with ideal colour and exposure, we still face the loss of spatial information.

Before a digital camera produces a RAW file, the lens’s point spread function, optical low-pass filter, pixel area and sampling frequency have already shaped the image.

Assuming an approximately linear, shift-invariant system, we can express this in the frequency domain.

$$
Y_d(f)=H_d(f)X(f)+N(f)
$$

Suppose the response we want from the film system is

$$
Y_f(f)=H_f(f)X(f)
$$

An intuitive approach would be

$$
\hat Y_f(f)=\frac{H_f(f)}{H_d(f)}Y_d(f)
$$

Undo the effects of the digital system first, then apply the response of the film system we want.

But wherever $H_d(f)$ gets very small, noise can be amplified dramatically. Where it reaches zero, this method can no longer recover the corresponding information about the scene.

To make matters worse, fine detail beyond the sampling limit can turn up at lower frequencies through aliasing.

A strand of hair, a finely woven fabric or the window frames of a distant building can take on entirely different spatial patterns in the two systems.

I gradually realised we were trying to solve two problems at once.

One was how to work backwards to estimate the world as it was before the digital camera photographed it.

The other was how to put that world through the process of forming an image on film.

The second was complicated enough.

The first might have no unique solution even in theory.

---

## 4. Film Keeps Its Secrets

Let’s say we’ve solved the input problem for now.

We have an ideal hyperspectral camera that can record the incident spectrum precisely at every point, with ample dynamic range and spatial resolution.

There’s still another question.

How much do we actually know about a roll of Gold 200?

When I first got hold of the manufacturers’ technical publications, I thought they contained a wealth of data.

Only later did I realise that much of it described the observable response of the film as a complete system under specific experimental conditions.

A great deal about its internal structure remains unknown.

A single light-sensitive layer, for instance, may consist of several emulsion sublayers with different speeds and crystal sizes.

In simplified form, we could write

$$
D(E)=D_f(E)+D_m(E)+D_s(E)
$$

We know the total density curve, but we may have no idea how the fast, medium and slow sublayers respond individually.

Many quite different sets of internal parameters could produce almost identical characteristic curves.

They might give very similar results on a uniform grey card, yet produce different grain structures, local contrast and colour transitions in a richly textured portrait.

Development itself involves complex interactions across space.

We could describe the behaviour of a development inhibitor with a simplified reaction–diffusion equation.

$$
\frac{\partial c}{\partial t}=D_c\nabla^2c+R(E,c)-kc
$$

Here $c$ is the local inhibitor concentration, $D_c$ the diffusion coefficient, $R$ the production term and $k$ an effective decay rate.

Chemicals produced in one area diffuse into their surroundings and affect development nearby.

So two pixels that receive exactly the same exposure can end up at different densities simply because of the pattern of light and dark around them.

We can model these relationships.

But what’s the diffusion coefficient? How strongly do the emulsion layers interact? How do the parameters change with development time and temperature?

You’d be hard pressed to find a public film data sheet that answers all those questions.

There’s a familiar concept in control theory for this.

**System identifiability.**

Suppose we can write the real system as

$$
Y=F(X,\theta)+\epsilon
$$

Here $X$ is the input, $Y$ the observation and $\theta$ the physical parameters inside the system.

We hope to estimate those parameters experimentally by solving

$$
\theta^*=\arg\min_\theta\sum_{i=1}^{n}\|F(X_i,\theta)-Y_i\|^2
$$

Yet there may well be two distinct sets of parameters,

$$
\theta_1\neq\theta_2
$$

that satisfy the following relation under every condition we’ve tested,

$$
F(X_i,\theta_1)\approx F(X_i,\theta_2)
$$

only to give entirely different results in a scene we’ve never tried before.

Being able to observe the inputs and outputs of a system doesn’t guarantee that we can uniquely determine all its internal states and parameters.

Studying film often gave me a familiar feeling from working on robotics simulations.

Mass, inertia, friction coefficients, the contact model, the joint controllers. Look at each one in isolation and it all seems perfectly reasonable.

Put them together and the robot still falls over.

The real world has a knack for keeping a few secrets in the interactions we overlook.

### No two frames alike

There’s a subtler problem still.

Take two pictures in succession with exactly the same light, lens, exposure settings, film formulation and development conditions. They’ll still come out different.

There’s randomness in the arrival of photons.

There’s randomness in the positions and sizes of the silver salt crystals.

Chance also plays a part in the formation of the latent image, the distribution of dye clouds and the microscopic reactions during development.

In a sense, a photograph on film is a single realisation of a random field.

We might approximate the dye structure after development as

$$
D(x,y)=\sum_{i=1}^{N}a_i K_i(x-x_i,y-y_i)
$$

Each dye cloud has its own position, size, shape and density.

Exposure, emulsion type and development conditions all influence the random variables involved.

When we enlarge a photograph on film, the grain we see is just one of countless possible outcomes.

I began to wonder whether reproducing a particular frame of film pixel for pixel made sense as a research goal.

Perhaps what we should be simulating is a conditional probability distribution.

$$
P_{\mathrm{sim}}(Y\mid X)\approx P_{\mathrm{film}}(Y\mid X)
$$

Given the same scene and exposure conditions, we want the simulation to produce a range of outcomes like those we’d get on real film.

Let $F_1$ and $F_2$ be two photographs taken on film under the same conditions, and $S$ the simulated result. We can define a simple relative error measure.

$$
R=\frac{\mathbb E[d(S,F_1)]}{\mathbb E[d(F_1,F_2)]}
$$

Suppose we measure colour, grain, spatial frequency, exposure response and other properties independently, and in each case the gap between simulation and film comes close to the natural variation between two frames of real film. For photography, that might be enough.

But that raises another question.

What is the real Gold 200?

The orange negative fresh out of the developing tank?

A scan from a Fuji Frontier?

A photograph with automatic colour correction applied by a Noritsu?

A negative copied with a digital camera and manually inverted by the photographer?

Or a darkroom print made on a particular paper with a particular enlarger?

The photograph we finally see is the product of many systems working together.

$$
I=F_{\mathrm{output}}\circ F_{\mathrm{scan}}\circ F_{\mathrm{development}}\circ F_{\mathrm{film}}\circ F_{\mathrm{lens}}(L)
$$

The same negative can yield strikingly different colours depending on the processing, scanning and printing workflow.

Think of the golden sunlight, the faintly cyan shadows and the warm skin tones we’ve come to recognise online. How much of that comes from the film itself? How much comes from the scanner, the habits of the lab technician or the photographer’s final aesthetic choices?

I realised I’d been trying to reproduce something exactly without being able to say quite where it began or ended.

---

## 5. Where to Go Next

None of these limitations made me feel that simulating film was pointless.

If anything, I suspect this is where the really interesting research begins.

A few directions in particular appeal to me.

### From results to relationships

If the complete chemical formulation of a film is hard to come by, could we run enough experiments to discover consistent patterns in its behaviour under different conditions?

How does the variance of the grain change with exposure, for instance?

$$
\sigma_D^2(E)=\operatorname{Var}(D\mid E)
$$

How is grain energy distributed across spatial frequencies?

$$
P(f\mid E)=\mathbb E\left[\left|\mathcal F\{D-\bar D\}(f)\right|^2\middle|E\right]
$$

Do the correlations between colour channels change with exposure?

$$
\Sigma(E)=\begin{bmatrix}\sigma_R^2 & \sigma_{RG} & \sigma_{RB}\\
\sigma_{GR} & \sigma_G^2 & \sigma_{GB}\\
\sigma_{BR} & \sigma_{BG} & \sigma_B^2\end{bmatrix}
$$

What path does a single colour trace through colour space as we go from four stops under to four stops over?

$$
\frac{\partial h}{\partial EV},\qquad\frac{\partial C}{\partial EV}
$$

Here $h$ is hue and $C$ is chroma.

We usually describe the spatial frequency response of film with a single MTF curve.

If we account for changes in exposure, wavelength and the local operating point, we could also investigate

$$
MTF(f,E,\lambda)
$$

We could describe the halation around a bright point as a response that depends jointly on distance, exposure energy and wavelength.

$$
H(r,E,\lambda)
$$

These questions remind me of an approach to research that’s interested me for a long time. In my own notes I call it “second-order principles”.

When a complex object is hard to describe directly, we can look at how its variables relate to one another, find statistical structures that hold steady across conditions and then study how outside influences change those structures.

The colours in a single photograph are easy to imitate.

The patterns a film stock reveals across thousands of combinations of lighting, exposure and spatial detail come much closer to its character.

### Identifying a film

We can borrow the methods of system identification from control engineering.

We could build an experimental dataset on real film using controlled lighting, colour charts, exposure bracketing, uniform exposures, point sources and spatial frequency tests.

We could then optimise the parameters of an equivalent system until it reliably reproduced the responses we observed.

For instance, we could write the objective as

$$
\begin{aligned}\theta^*=\arg\min_\theta\big(&\lambda_c L_{\mathrm{color}}\\
+&\lambda_g L_{\mathrm{grain}}\\
+&\lambda_s L_{\mathrm{spatial}}\\
+&\lambda_e L_{\mathrm{exposure}}\\
+&\lambda_h L_{\mathrm{halation}}\big)\end{aligned}
$$

That would ask one model to satisfy constraints on colour, grain, spatial structure, changes in exposure and the spread of halation all at once.

We could even keep a physics-based model at the centre and use a small neural network to compensate for residual effects that are difficult to describe explicitly.

$$
\hat Y=F_{\mathrm{physics}}(X;\theta)+R_\phi(X,z)
$$

Here $z$ could be a latent variable used to generate random structure.

We may never need to know the exact location of every silver halide crystal.

After all, when we design a robot controller, we don’t have to simulate every atom in the arm.

A model that’s accurate enough, has a clear physical interpretation and generalises across conditions is already enormously valuable.

### Rethinking the camera

There’s a more distant possibility, too.

If an ordinary RGB sensor loses some of the spectral information, why not start with the sensor itself?

We could add more colour channels and use multispectral sampling to capture a richer description of the scene.

We might even design a set of sensor responses specifically for classic film stocks, aiming to capture as much as possible of the spectral information their different emulsions need.

Suppose we have $n$ target film stocks, each with a spectral sensitivity matrix $\mathbf F_i$. We could jointly optimise the sensor’s spectral response $\mathbf S$ and the conversion matrix $\mathbf A_i$ for each stock.

$$
\min_{\mathbf S,\{\mathbf A_i\}}\sum_{i=1}^{n}w_i\left\|\mathbf F_i-\mathbf A_i\mathbf S\right\|_F^2
$$

We’d also have to account for practical constraints, including whether we could manufacture the filters, how much light they’d transmit, sensor noise and the number of channels.

We might never need to recover the full continuous spectrum of natural light.

We could look directly for a measurement space rich enough for the photographic materials we have in mind.

Perhaps the possibility of becoming any of several different photographic materials could be built into a digital camera from the very first hardware design.

That idea still fascinates me.

---

## 6. Why I Love Film

After spending so long on the technical questions, one day a very simple one occurred to me.

Suppose someone handed me a perfect algorithm tomorrow.

It could turn every picture in the camera roll on my phone into a photograph that even the most experienced photographer couldn’t distinguish from one shot on film.

Would I still want to own a real film camera?

I thought about it for a while.

I would.

It struck me that the thing I’d spent all this time studying might account for only part of what it feels like to shoot film.

I love opening the back of the camera, dropping in a roll and carefully drawing the leader across to the other side.

I love closing the back, firing off a few blank frames and checking that the rewind spindle turns.

I love watching the frame counter inch its way from 1 to 36.

Before a trip, I like deciding which roll of film and which lens to take that day, then living with the consequences of that decision for the next few dozen photographs.

I also like those few seconds after taking a picture when there’s nothing to see.

For those few seconds, you have to trust what you just saw.

You don’t know if you got the exposure right, if the focus fell where you wanted it or if the person who just walked through the frame blinked.

It’s already happened.

You lower the camera and keep walking.

### The inconveniences

For decades, digital photography has been chipping away at the limitations of taking pictures.

We have almost unlimited storage. We can change ISO whenever we like, shoot handheld in near darkness, see the result immediately and fire off dozens of frames in a burst to pick the best one later.

These are wonderful advances.

I have no interest in denying their value, and I don’t see any inherent romantic virtue in older technology.

But I’ve gradually realised that as some of those limitations disappeared, a few experiences I treasured went with them.

With only 24 frames on a roll, we weigh each press of the shutter differently.

With a single film speed for the whole roll, we start paying attention to the weather, the light and the passage of the day.

When we can’t review the picture straight away, more of our attention stays with what’s unfolding in front of us.

When processing takes a few days, taking a photograph and looking at it become two separate events.

Sometimes, by the time a photograph finally appears in front of me, I’ve forgotten I ever took it.

It’s a curious feeling.

As though the person I was a few days ago had sent me a letter.

I began to think that the equipment itself has a say in the decisions a photographer makes.

Give someone a camera that can shoot a burst whenever they like and another with two frames of film left. Even with identical lenses and identical image quality, they might come home with completely different photographs.

Go out with a 28mm prime and you gradually get into the habit of taking a few steps forward.

Carry a camera with a waist-level finder and you get used to looking down, seeing the world around you from a different height.

Load a roll of ISO 100 film and you start caring what time the sun sets.

The physical properties of the equipment change how people behave, and in the end they change the photograph itself.

All of this has already happened before light enters the lens.

I can write hundreds of lines of code to simulate the spherical aberration, chromatic aberration and field curvature of an old lens.

What I can hardly hope to simulate after the photograph has been taken is the two steps someone took forward because they were using that lens.

---

## 7. A Slightly Inconvenient Camera

Gradually, our project took a new direction.

We call it **Camera Roll Challenge**.

<figure class="shots shots-3" markdown>

[![The CR-10 camera in its leather case](../../images/camera-roll/case-cr10.webp){ loading=lazy }](../../images/camera-roll/case-cr10.webp)
[![The CR-24 panoramic camera in its leather case](../../images/camera-roll/case-cr24.webp){ loading=lazy }](../../images/camera-roll/case-cr24.webp)
[![The CR-79 instant camera in its leather case](../../images/camera-roll/case-cr79.webp){ loading=lazy }](../../images/camera-roll/case-cr79.webp)

<figcaption>Three cameras: the CR-10, the panoramic CR-24 and the CR-79 instant camera.</figcaption>

</figure>

The first thing you do with this camera is choose a roll of film.

Some rolls give you just 12 frames, others 24. Once you’ve opened a roll, you have to finish it before you can load another.

<figure class="shots shots-2" markdown>

[![The film store, with rows of film canisters](../../images/camera-roll/film-shelf.webp){ loading=lazy }](../../images/camera-roll/film-shelf.webp)
[![The camera back open, with a roll of Vivid loaded](../../images/camera-roll/load-film.webp){ loading=lazy }](../../images/camera-roll/load-film.webp)

<figcaption>Pick a roll from the store, choose a format and a way to play, then break the seal.</figcaption>

</figure>

Before heading out, you can fit a wide-angle lens, a soft-focus filter, a half-frame back or a motor drive that advances the film for continuous shooting.

Once you start shooting, though, those choices stay with you for the whole roll.

<figure class="shots shots-4" markdown>

[![The kit bench: lenses](../../images/camera-roll/kit-lenses.webp){ loading=lazy }](../../images/camera-roll/kit-lenses.webp)
[![The kit bench: filters for the CR-10](../../images/camera-roll/kit-filters-cr10.webp){ loading=lazy }](../../images/camera-roll/kit-filters-cr10.webp)
[![The kit bench: filters for the CR-24](../../images/camera-roll/kit-filters-cr24.webp){ loading=lazy }](../../images/camera-roll/kit-filters-cr24.webp)
[![The kit bench: spirit level and camera backs](../../images/camera-roll/kit-body.webp){ loading=lazy }](../../images/camera-roll/kit-body.webp)

<figcaption>The kit bench, before you head out: lenses, filters, a spirit level and camera backs.</figcaption>

</figure>

Then I had another thought. Now that we had a digital system for making photographic materials, why limit ourselves to films that had existed in the physical world?

A virtual film could have properties no real film could ever have.

That’s how we came up with these peculiar rolls.

**A roll you can only shoot in the rain.**

You might have carried it around for days under relentlessly clear skies.

Until one afternoon, at last, it starts raining outside your window.

**A roll that makes you travel a certain distance between frames.**

You have to walk down street after street to finish it.

Maybe, just to finish the roll, you’ll turn for the first time into an alley you pass every day without ever going in.

**A roll you can only shoot in one place.**

You might come back to the same junction for days, watching what happens to the same tree, the same shop, the same window at different hours.

**A roll you can only use during golden hour.**

The sun sets every day, but you have only a little while to take pictures.

**A roll that’s slowly going bad.**

With every frame you shoot, the emulsion behaves more erratically. Before it loses the ability to form an image altogether, you have to decide what to save those last few exposures for.

There’s also film that won’t let you frame a shot in the usual way, and rolls with peculiar demands about timing, format and how you shoot.

After the last frame, you rewind the film, send it to the darkroom and wait for it to develop.

Once processed, the negatives are laid out on a light box. You can choose a photographic paper to make an enlargement or pick a scanner to get the picture you want.

<figure class="shots shots-4" markdown>

[![Negatives under the red darkroom light](../../images/camera-roll/darkroom.webp){ loading=lazy }](../../images/camera-roll/darkroom.webp)
[![Orange negatives on the light box](../../images/camera-roll/light-box.webp){ loading=lazy }](../../images/camera-roll/light-box.webp)
[![Frame 2 printed: trees and houses under a blue sky](../../images/camera-roll/print-02.webp){ loading=lazy }](../../images/camera-roll/print-02.webp)
[![Frame 7 printed: a backlit tree on the grass](../../images/camera-roll/print-07.webp){ loading=lazy }](../../images/camera-roll/print-07.webp)

<figcaption>A roll of Timberline, from the red light of the darkroom to negatives on the light box to photographs.</figcaption>

</figure>

At the end you get a contact sheet for the entire roll.

It records where you went, how long you spent, what equipment you chose and the moments when you decided to press the shutter.

<figure class="shots shots-1" markdown>

[![The contact sheet for the whole roll of Timberline](../../images/camera-roll/contact-sheet.webp){ loading=lazy }](../../images/camera-roll/contact-sheet.webp)

<figcaption>The contact sheet from the same roll of Timberline.</figcaption>

</figure>

I want each roll to be a little experience of its own.

All the spectral calculations, development models, lens optics and grain simulations that once absorbed me are still inside the camera.

Their job is to make the experience more convincing.

### From material to craft

I still want this camera to have the most accurate image formation model I can give it.

I’ll keep studying how emulsion layers interact, how grain is distributed at different exposures and how light travels through a lens, a negative and photographic paper.

I’ll keep looking for real film samples, running experiments, taking measurements and checking the results.

But I’ve stopped obsessing over whether I can prove that the red on one of our virtual rolls, under a particular light, matches exactly the red on a particular batch of Kodak Gold 200 made decades ago.

I’d much rather give each virtual film its own material properties, its own way of being used and a temperament of its own.

It might have a distinctive exposure latitude, drift towards a particular colour as you overexpose it, grow coarse grain in the shadows or be unusually sensitive to certain kinds of light.

Over roll after roll, you could get to know it.

You’d learn what weather and what scenes suit it, how much extra exposure to give it when you’re looking at a stand of backlit trees, and when it might surprise you.

Just as we learn to work with a real photographic material.

A potter needs to know the moisture content of the clay, how much it shrinks and how a glaze changes at different temperatures.

A carpenter needs to understand the grain of the wood, its hardness and how it responds to forces applied from different directions.

Materials have their own rules and their own limits. Over years of living with those rules, people develop experience, skill and a sense of what looks right to them.

I think photography can be a craft in much the same way.

Even if a material exists only inside a computer, the experience we build up around it can still be real, provided its behaviour is consistent enough for us to master through observation, practice and study.

The digital world has given us the freedom to change every parameter at will.

I find myself drawn to another question.

What happens if we willingly give up some of that freedom and accept the limitations of a material?

At a time when we’re getting so good at generating perfect images in an instant, I find the prospect of returning to a slow craft like this deeply appealing.

---

## Epilogue

I started this project because I believed that with a sufficiently accurate physical model, I could make a roll of film all over again in the digital world.

I learnt that we can calculate spectra, model dyes, generate grain through stochastic processes and even approximate the aberrations a decades-old lens produces at the edges of the frame.

If we think of photography as a complete system, all that effort went into studying just one part of it.

$$
\text{Light}\rightarrow\text{Photographic material}\rightarrow\text{Photograph}
$$

A great deal happens before we get to that equation.

What makes someone go out today, choose this street, stop at a particular corner, raise the camera and, at one particular instant, decide to press the shutter?

A camera quietly has a hand in all of those things.

I think that may be why I finally gave up on the pursuit of perfect film simulation.

You have one frame left on the roll. The sun is setting. Someone happens to walk down the street in front of you.

Do you press the shutter now?

Or wait a little longer?

Maybe the next moment will be better.

Maybe nothing will happen.

**I want to make a camera that gets people asking themselves that question again.**
