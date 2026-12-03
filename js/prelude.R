# Prelude: wird beim Start von webR einmal geladen.
#
# DescTools laesst sich in webR (R im Browser) aktuell nicht laden, weil die
# Abhaengigkeit rootSolve dort fehlt. Die wenigen Funktionen, die im Kurs
# gebraucht werden, sind hier in Base R nachgebaut. Sie heissen gleich und
# liefern dieselben Zahlen, die Ausgabe ist aber schlichter als im Original.

MeanCI <- function(x, conf.level = 0.95, na.rm = FALSE) {
  if (na.rm) x <- x[!is.na(x)]
  n <- length(x); m <- mean(x); se <- sd(x) / sqrt(n)
  q <- qt(1 - (1 - conf.level) / 2, df = n - 1)
  c(mean = m, lwr.ci = m - q * se, upr.ci = m + q * se)
}

BinomCI <- function(x, n, conf.level = 0.95, method = "wilson") {
  p <- x / n; z <- qnorm(1 - (1 - conf.level) / 2)
  ci <- switch(method,
    wald = p + c(-1, 1) * z * sqrt(p * (1 - p) / n),
    wilson = {
      mid <- (p + z^2 / (2 * n)) / (1 + z^2 / n)
      hw <- z * sqrt(p * (1 - p) / n + z^2 / (4 * n^2)) / (1 + z^2 / n)
      mid + c(-1, 1) * hw
    },
    clopper = , "clopper-pearson" = as.numeric(binom.test(x, n, conf.level = conf.level)$conf.int),
    stop("method muss 'wilson', 'wald' oder 'clopper-pearson' sein")
  )
  ci <- pmin(pmax(ci, 0), 1)
  matrix(c(p, ci), nrow = 1, dimnames = list(NULL, c("est", "lwr.ci", "upr.ci")))
}

# Hinweis: Vereinfachter Nachbau. Das echte DescTools::BinomCIn loest die
# Wilson-Breite per uniroot() nach n auf und rundet nicht (p = 0.5, width = 0.06
# gibt ca. 1063.2). Dieser Nachbau rundet die Wald-Formel auf (1068).
BinomCIn <- function(p = 0.5, width, conf.level = 0.95) {
  z <- qnorm(1 - (1 - conf.level) / 2)
  ceiling(z^2 * p * (1 - p) / (width / 2)^2)
}

CramerV <- function(x, y = NULL) {
  if (!is.null(y)) x <- table(x, y)
  chi <- suppressWarnings(chisq.test(x, correct = FALSE)$statistic)
  unname(sqrt(chi / (sum(x) * (min(dim(x)) - 1))))
}

# Block 2: Zusammenhangsmasse fuer Kreuztabellen (DescTools-Ersatz).
# Zeilen = Exposition (ja zuerst), Spalten = Ereignis (ja zuerst).
.rl_2x2 <- function(x, y) {
  if (!is.null(y)) x <- table(x, y)
  x <- as.matrix(x)
  if (!all(dim(x) == 2)) stop("es braucht eine 2x2-Tabelle")
  x
}

RelRisk <- function(x, y = NULL, conf.level = NA, ...) {
  x <- .rl_2x2(x, y)
  rr <- (x[1, 1] / sum(x[1, ])) / (x[2, 1] / sum(x[2, ]))
  if (is.na(conf.level)) return(unname(rr))
  # Konfidenzintervall nach der Wald-Methode (log-Skala)
  se <- sqrt(1 / x[1, 1] - 1 / sum(x[1, ]) + 1 / x[2, 1] - 1 / sum(x[2, ]))
  z <- qnorm(1 - (1 - conf.level) / 2)
  c("rel. risk" = rr, lwr.ci = rr * exp(-z * se), upr.ci = rr * exp(z * se))
}

OddsRatio <- function(x, y = NULL, conf.level = NA, ...) {
  x <- .rl_2x2(x, y)
  or <- (x[1, 1] * x[2, 2]) / (x[1, 2] * x[2, 1])
  if (is.na(conf.level)) return(unname(or))
  se <- sqrt(sum(1 / x))
  z <- qnorm(1 - (1 - conf.level) / 2)
  c("odds ratio" = or, lwr.ci = or * exp(-z * se), upr.ci = or * exp(z * se))
}

ContCoef <- function(x, y = NULL) {
  if (!is.null(y)) x <- table(x, y)
  chi <- suppressWarnings(chisq.test(x, correct = FALSE)$statistic)
  unname(sqrt(chi / (chi + sum(x))))
}

Freq <- function(x, breaks = NULL, right = TRUE) {
  if (!is.null(breaks)) x <- cut(x, breaks = breaks, right = right)
  tab <- table(x)
  data.frame(level = names(tab), freq = as.vector(tab),
             perc = round(as.vector(prop.table(tab)), 3),
             cumfreq = cumsum(as.vector(tab)),
             cumperc = round(cumsum(as.vector(prop.table(tab))), 3))
}

# ---- Datensaetze aus dem Kurs (nachgebaut) -------------------------------
# Die Excel-Dateien von signorell.net lassen sich im Browser nicht laden.
# Diese Datensaetze haben dieselben Spalten wie im Kurs, die Werte sind aber
# kuenstlich erzeugt. Die Zahlen weichen deshalb vom Buch ab.
.rl_daten <- new.env()

# Block 7, Uebung 19.10.3: Preis einer Kiste (CHF), Wandflaeche (m2), Kistentyp
.rl_daten$kisten <- data.frame(
  preis = c(43.52, 38.37, 53.31, 50.77, 41.24, 72.29, 40.01, 63.79, 36.16, 44.45,
    29.13, 37.26, 71.73, 38.52, 17.23, 33.33, 36.66, 31.19, 64.04, 72, 65.37,
    56.04, 45.73, 68.11, 48.43, 14.78, 22.35, 55.54, 40.97, 36.45, 45.6, 9.43,
    61.03, 22.93, 52.98, 58.66, 52.44, 42.7, 71.95, 27.99, 56.02, 39.87,
    57.67, 32.24, 67.03, 20.78, 65.27, 41.32, 76.03, 44.33, 51.08, 41.69, 40,
    59.35, 45.58, 52.16, 33.7, 57.62, 27.13, 55.41),
  wandflaeche = c(1.8, 3.42, 4.77, 4.41, 3.63, 4.23, 3.24, 3.31, 2.55, 3.01, 2.29, 3.93,
    5.17, 4.03, 1.5, 3.75, 3.11, 3.08, 4.04, 5.65, 5.42, 5.37, 2.06, 4.66,
    2.82, 1.21, 1.29, 4.76, 2.61, 2.97, 2.59, 0.84, 5.54, 1.75, 4.56, 3.77,
    3.61, 2.65, 5.09, 1.77, 2.86, 3.33, 3.38, 2.81, 4.14, 2.59, 5.77, 1.02,
    4.78, 1.86, 4.36, 2.86, 1.1, 4.63, 4.05, 4.07, 3.74, 4.9, 1.76, 5.13),
  typ = c("Metall", "Karton", "Karton", "Karton", "Karton", "Metall", "Karton",
    "Metall", "Karton", "Holz", "Karton", "Karton", "Metall", "Karton",
    "Holz", "Karton", "Holz", "Karton", "Metall", "Karton", "Holz", "Karton",
    "Metall", "Metall", "Metall", "Karton", "Holz", "Holz", "Metall",
    "Karton", "Holz", "Karton", "Karton", "Karton", "Karton", "Metall",
    "Holz", "Metall", "Metall", "Holz", "Metall", "Karton", "Metall", "Holz",
    "Metall", "Karton", "Karton", "Metall", "Metall", "Metall", "Holz",
    "Holz", "Metall", "Holz", "Holz", "Karton", "Karton", "Karton", "Karton",
    "Karton")
)

# Block 7, Uebung 19.10.2: Umsatz (1000 Stueck), Werbeausgaben (1000 CHF)
.rl_daten$werbemix <- data.frame(
  umsatz = c(13.3, 10.8, 15, 10.5, 18.9, 6.7, 19.3, 21, 21.2, 15.1, 15.2, 25.6, 19.3,
    17.3, 12.2, 15.4, 9.7, 20.1, 24.1, 20.8, 11.8, 16.9, 18.4, 12.7, 3.8,
    11.2, 12.5, 13.9, 14.1, 13.9, 16.5, 9.2, 18.8, 24.6, 14.4, 12.1, 9.6,
    11.1, 15.6, 11.9, 15.7, 8.8, 15.4, 8.4, 18, 26.8, 7.8, 12.9, 17.9, 13.7),
  tv = c(216, 81.4, 123, 36.5, 289, 13.2, 176.5, 231.7, 263.3, 21.9, 201.7, 264.7,
    268.3, 174.2, 182.1, 115.7, 113.6, 181.5, 261, 207.4, 49.7, 168.6, 206.6,
    163.1, 35.2, 189.8, 19.2, 143.8, 105.7, 193.7, 132.7, 127.5, 276.4, 244.5,
    166.6, 41.1, 141.8, 25.1, 230, 34.3, 185, 76.7, 290.4, 185.3, 195.5,
    276.5, 52.9, 105.4, 222.4, 207.4),
  radio = c(6, 16.7, 48, 29.7, 17.3, 20.7, 33.5, 36, 33.7, 44.2, 23.5, 42.7, 30.8,
    40.6, 5.8, 38.9, 1.1, 40.9, 45.9, 46.3, 23.4, 29.6, 32.6, 13.2, 7, 0.1,
    47.3, 23.9, 42.1, 19, 32.4, 1.3, 14.3, 47.9, 5.6, 39.8, 4.3, 30.5, 3.9,
    49.8, 20, 22, 5.5, 1.4, 29.2, 45.4, 26.3, 30, 40.2, 16.9),
  print = c(51, 4.2, 3.8, 2, 51.8, 12.3, 53.6, 46.3, 50, 10.1, 37.8, 53, 54.9, 29.3,
    30.9, 32.2, 52.7, 50.6, 79.6, 40.8, 8.8, 26, 20.1, 43.2, 36.1, 48, 24, 31,
    21.4, 48.1, 29.7, 21.2, 71.3, 74.8, 49.8, 2, 39.7, 12.4, 39, 30.4, 30.4,
    15.8, 78.4, 59.4, 41.8, 44.6, 18.7, 21.7, 23.3, 48.8)
)

for (.n in ls(.rl_daten)) assign(.n, get(.n, envir = .rl_daten))
rm(.n)

# Block 0: Datensaetze aus dem Vorbereitungsauftrag. Sie werden nur ueber
# read_xlsx() bzw. ladeBuchdaten() geladen und liegen nicht schon im
# Workspace, damit man das Einlesen selbst ueben kann.
# us.xlsx (Uebung 2.7.3): echte Werte aus dem R-Datensatz state.x77 (1977).
.rl_daten$us <- data.frame(
  state = rownames(state.x77), region = state.region, state.x77, row.names = NULL)
names(.rl_daten$us) <- c("state", "region", "population", "income", "illiteracy",
                         "lifexp", "murder", "hsgrad", "frost", "area")

# pizza.xlsx (Uebung 2.7.2): Spalten wie im Buch, Werte kuenstlich erzeugt
# (mit einigen fehlenden Werten wie im Original).
local({
  alt <- if (exists(".Random.seed", envir = globalenv())) get(".Random.seed", envir = globalenv())
  set.seed(2007)
  n <- 120
  area <- sample(c("Brent", "Camden", "Westminster"), n, replace = TRUE, prob = c(0.4, 0.3, 0.3))
  count <- sample(1:6, n, replace = TRUE, prob = c(0.2, 0.3, 0.2, 0.15, 0.1, 0.05))
  delivery <- round(rgamma(n, shape = 6, rate = 0.25), 1)
  d <- data.frame(
    index = 1:n,
    weekday = sample(c("Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"), n, replace = TRUE),
    area = area,
    count = count,
    price = round(count * runif(n, 9, 14) + rnorm(n, 0, 2), 2),
    operator = sample(c("Allanah", "Maria", "Rhonda"), n, replace = TRUE),
    driver = sample(c("Butcher", "Carpenter", "Carter", "Farmer", "Hunter", "Miller", "Taylor"),
                    n, replace = TRUE),
    delivery_min = delivery,
    temperature = round(62 - 0.45 * delivery + rnorm(n, 0, 3), 1),
    wine_ordered = rbinom(n, 1, 0.2),
    quality = sample(c("low", "medium", "high"), n, replace = TRUE, prob = c(0.25, 0.45, 0.3))
  )
  d$price[c(7, 38, 81)] <- NA
  d$temperature[c(15, 66)] <- NA
  d$quality[c(22, 90, 104)] <- NA
  .rl_daten$pizza <- d
  if (is.null(alt)) rm(".Random.seed", envir = globalenv()) else assign(".Random.seed", alt, envir = globalenv())
})

# Hilfsfunktion aus dem Vorbereitungsauftrag. In RStudio laedt sie die Datei
# aus dem Internet herunter; hier liefert sie den nachgebauten Datensatz.
ladeBuchdaten <- function(datei) as.data.frame(read_xlsx(datei))

# Pakete muss man im Browser nicht installieren.
install.packages <- function(pkgs, ...) {
  message("Hinweis: Im Browser musst du nichts installieren (",
          paste(pkgs, collapse = ", "), "). In RStudio machst du das einmal pro Computer.")
  invisible(NULL)
}

# Ersatz fuer readxl::read_xlsx: liefert die nachgebauten Kurs-Datensaetze,
# z.B. read_xlsx("http://www.signorell.net/buch/kisten.xlsx").
read_xlsx <- function(path, ...) {
  name <- sub("\\.xlsx?$", "", basename(path))
  if (exists(name, envir = .rl_daten, inherits = FALSE)) return(get(name, envir = .rl_daten))
  stop("'", basename(path), "' gibt es im Browser nicht. Verfügbar: ",
       paste0(ls(.rl_daten), ".xlsx", collapse = ", "))
}
read_excel <- read_xlsx

# Varianzinflationsfaktor wie DescTools::VIF (bzw. car::vif). Bei Faktoren mit
# mehreren Stufen kommt wie im Original der verallgemeinerte VIF (GVIF).
VIF <- function(mod) {
  v <- vcov(mod)
  asgn <- attr(model.matrix(mod), "assign")
  if (names(coef(mod))[1] == "(Intercept)") { v <- v[-1, -1]; asgn <- asgn[-1] }
  terme <- labels(terms(mod))
  if (length(terme) < 2) stop("Das Modell braucht mindestens 2 Prädiktoren.")
  R <- cov2cor(v)
  detR <- det(R)
  res <- matrix(0, length(terme), 3,
                dimnames = list(terme, c("GVIF", "Df", "GVIF^(1/(2*Df))")))
  for (i in seq_along(terme)) {
    s <- which(asgn == i)
    res[i, 1] <- det(as.matrix(R[s, s])) * det(as.matrix(R[-s, -s])) / detR
    res[i, 2] <- length(s)
  }
  if (all(res[, 2] == 1)) return(res[, 1])
  res[, 3] <- res[, 1]^(1 / (2 * res[, 2]))
  res
}

library <- function(package, ...) {
  pkg <- as.character(substitute(package))
  if (pkg %in% c("DescTools", "DescToolsX", "readxl")) {
    message("Hinweis: '", pkg, "' ist im Browser nicht verfügbar. ",
            "Die benötigten Funktionen sind bereits geladen.")
    return(invisible(NULL))
  }
  base::library(pkg, character.only = TRUE, ...)
}

# Wird von der App zum automatischen Pruefen von Code-Aufgaben benutzt.
.rl_check <- function(user, solution, expr = ".res", tol = 1e-4) {
  run <- function(code) {
    env <- new.env(parent = globalenv())
    val <- eval(parse(text = code), envir = env)
    assign(".res", val, envir = env)
    env
  }
  show <- function(v) paste(utils::capture.output(print(v)), collapse = "\n")
  eu <- tryCatch(run(user), error = function(e) conditionMessage(e))
  if (is.character(eu)) return(list(ok = FALSE, msg = paste("Fehler in deinem Code:", eu)))
  es <- run(solution)
  b <- eval(parse(text = expr), envir = es)
  a <- tryCatch(eval(parse(text = expr), envir = eu), error = function(e) NULL)
  if (is.null(a)) return(list(ok = FALSE, msg = "Dein Code liefert noch kein passendes Ergebnis."))
  strip <- function(v) if (is.numeric(v) || is.logical(v)) as.numeric(unname(unclass(v))) else v
  same <- function(x, y) {
    # Zahlen relativ vergleichen, damit sehr kleine Werte (z. B. p-Werte nahe 0) nicht mit 0 verwechselt werden
    if (is.numeric(x) && is.numeric(y) && length(x) == length(y) && !anyNA(x) && !anyNA(y) &&
        is.null(dim(x)) == is.null(dim(y))) {
      return(all(abs(x - y) <= tol * pmax(abs(y), .Machine$double.xmin)))
    }
    isTRUE(all.equal(x, y, tolerance = tol, check.attributes = FALSE))
  }
  ok <- same(strip(a), strip(b))
  list(ok = ok, msg = if (ok) "Richtig!" else paste0("Noch nicht. Dein Ergebnis:\n", show(a)))
}

# Fuehrt Code Ausdruck fuer Ausdruck aus wie die R-Konsole. Fehler und
# Warnungen werden als Text ausgegeben, damit die Ausgabe davor erhalten bleibt.
.rl_run <- function(code) {
  exprs <- tryCatch(parse(text = code), error = function(e) {
    cat("Fehler (Syntax):", conditionMessage(e), "\n", file = stderr()); NULL
  })
  for (e in exprs) {
    ok <- withCallingHandlers(
      tryCatch({
        r <- withVisible(eval(e, envir = globalenv()))
        if (r$visible) print(r$value)
        TRUE
      }, error = function(err) {
        cat("Fehler:", conditionMessage(err), "\n", file = stderr()); FALSE
      }),
      warning = function(w) {
        cat("Warnung:", conditionMessage(w), "\n", file = stderr())
        invokeRestart("muffleWarning")
      },
      message = function(m) {
        cat(conditionMessage(m), file = stderr())
        invokeRestart("muffleMessage")
      }
    )
    if (!ok) break
  }
  invisible(NULL)
}
