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
  ok <- isTRUE(all.equal(strip(a), strip(b), tolerance = tol, check.attributes = FALSE))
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
