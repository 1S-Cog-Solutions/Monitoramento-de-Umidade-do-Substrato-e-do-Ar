-- =====================================================================
-- VIEWS DA DASHBOARD - Cog Solutions
-- Rodar DEPOIS do MonitoramentoCogumelo.sql (as tabelas precisam existir).
--
-- Todas as views têm idEmpresa e idAmbiente, para a API filtrar os dados
-- de cada cliente com: WHERE idEmpresa = ? AND idAmbiente = ?
-- =====================================================================

USE cog_solutions;

-- As views antigas (fixas no sensor 1 e sem empresa) foram substituídas pelas de baixo
DROP VIEW IF EXISTS vw_leitura_faixa_temperatura;
DROP VIEW IF EXISTS vw_leitura_umidade_ar;
DROP VIEW IF EXISTS vw_leitura_umidade_solo;
DROP VIEW IF EXISTS vw_grafico_temperatura;
DROP VIEW IF EXISTS vw_grafico_umidade_ar;
DROP VIEW IF EXISTS vw_grafico_umidade_solo;


-- ---------------------------------------------------------------------
-- 1) ÚLTIMA LEITURA DE CADA SENSOR (cards de leitura atual / KPIs)
-- Uma linha por sensor: a leitura mais recente dele.
-- O sensor capacitivo só preenche umidadeSolo (o resto vem NULL).
-- Primeiro acha a data mais recente de cada sensor (GROUP BY, uma passada
-- só na tabela) e, se duas leituras tiverem a mesma data, fica com a de
-- maior id. Assim a view continua rápida com milhares de leituras.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_ultima_leitura AS
SELECT a.fkEmpresa          AS idEmpresa,
       a.IdAmbienteCultivo  AS idAmbiente,
       a.nome               AS camara,
       s.idSensor,
       s.tipo               AS tipoSensor,
       s.statuss            AS statusSensor,
       l.id_leitura         AS idLeitura,
       l.Temperatura        AS temperatura,
       l.umidadeAr,
       l.umidadeSolo,
       l.dtHora,
       DATE_FORMAT(l.dtHora, '%d/%m %H:%i') AS dataHora
FROM leitura l
JOIN (
    -- id da leitura mais recente de cada sensor
    SELECT l2.fkSensor, MAX(l2.id_leitura) AS idLeitura
    FROM leitura l2
    JOIN (
        -- data da leitura mais recente de cada sensor
        SELECT fkSensor, MAX(dtHora) AS maiorData
        FROM leitura
        GROUP BY fkSensor
    ) recente ON recente.fkSensor = l2.fkSensor
             AND recente.maiorData = l2.dtHora
    GROUP BY l2.fkSensor
) ultima               ON ultima.fkSensor     = l.fkSensor
                      AND ultima.idLeitura    = l.id_leitura
JOIN sensor s          ON s.idSensor          = l.fkSensor
JOIN ambienteCultivo a ON a.IdAmbienteCultivo = s.fkAmbienteCultivo;


-- ---------------------------------------------------------------------
-- 2) HISTÓRICO DE LEITURAS (gráficos de linha do Chart.js)
-- Todas as leituras com a câmara, a hora já formatada e a fase/faixa ideal
-- do lote que estava ativo na hora da leitura (tela de Histórico).
-- A rota pega as mais recentes com ORDER BY dtHora DESC LIMIT n.
-- LEFT JOIN para a leitura aparecer mesmo sem lote ou sem faixa cadastrada.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_historico_leituras AS
SELECT a.fkEmpresa          AS idEmpresa,
       a.IdAmbienteCultivo  AS idAmbiente,
       a.nome               AS camara,
       s.idSensor,
       l.id_leitura         AS idLeitura,
       l.Temperatura        AS temperatura,
       l.umidadeAr,
       l.umidadeSolo,
       l.dtHora,
       DATE_FORMAT(l.dtHora, '%H:%i:%s') AS hora,
       DATE_FORMAT(l.dtHora, '%d/%m/%Y') AS data,
       lo.fase_atual        AS fase,
       pt.valor_min         AS temperaturaMin,
       pt.valor_max         AS temperaturaMax,
       pa.valor_min         AS umidadeArMin,
       pa.valor_max         AS umidadeArMax,
       ps.valor_min         AS umidadeSoloMin,
       ps.valor_max         AS umidadeSoloMax
FROM leitura l
JOIN sensor s          ON s.idSensor          = l.fkSensor
JOIN ambienteCultivo a ON a.IdAmbienteCultivo = s.fkAmbienteCultivo
LEFT JOIN lote lo      ON lo.fkAmbienteCultivo = a.IdAmbienteCultivo
                      AND l.dtHora >= lo.dt_inicio
                      AND (lo.dt_final IS NULL OR l.dtHora <= lo.dt_final)
LEFT JOIN Parametro pt ON pt.fkEmpresa = a.fkEmpresa AND pt.fase = lo.fase_atual AND pt.faixa_ideal = 'temperatura'
LEFT JOIN Parametro pa ON pa.fkEmpresa = a.fkEmpresa AND pa.fase = lo.fase_atual AND pa.faixa_ideal = 'umidadeAr'
LEFT JOIN Parametro ps ON ps.fkEmpresa = a.fkEmpresa AND ps.fase = lo.fase_atual AND ps.faixa_ideal = 'umidadeSolo';


-- ---------------------------------------------------------------------
-- 3) MÉDIA, MÍNIMO E MÁXIMO POR DIA (histórico / relatórios)
-- Uma linha por câmara e por dia. AVG, MIN e MAX ignoram os NULL.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_resumo_diario AS
SELECT a.fkEmpresa                         AS idEmpresa,
       a.IdAmbienteCultivo                 AS idAmbiente,
       a.nome                              AS camara,
       DATE(l.dtHora)                      AS dia,
       DATE_FORMAT(MIN(l.dtHora), '%d/%m') AS diaFormatado,
       ROUND(AVG(l.Temperatura), 1)        AS temperaturaMedia,
       MIN(l.Temperatura)                  AS temperaturaMin,
       MAX(l.Temperatura)                  AS temperaturaMax,
       ROUND(AVG(l.umidadeAr), 1)          AS umidadeArMedia,
       MIN(l.umidadeAr)                    AS umidadeArMin,
       MAX(l.umidadeAr)                    AS umidadeArMax,
       ROUND(AVG(l.umidadeSolo), 1)        AS umidadeSoloMedia,
       MIN(l.umidadeSolo)                  AS umidadeSoloMin,
       MAX(l.umidadeSolo)                  AS umidadeSoloMax,
       COUNT(*)                            AS qtdLeituras
FROM leitura l
JOIN sensor s          ON s.idSensor          = l.fkSensor
JOIN ambienteCultivo a ON a.IdAmbienteCultivo = s.fkAmbienteCultivo
GROUP BY a.fkEmpresa, a.IdAmbienteCultivo, a.nome, DATE(l.dtHora);


-- ---------------------------------------------------------------------
-- 4) LEITURAS FORA DA FAIXA IDEAL (alertas)
-- A fase vem do lote que estava ativo na hora da leitura, e a faixa vem
-- da tabela Parametro (empresa + fase + variável).
-- Filtra pela coluna preenchida, e não pelo tipo do sensor, porque o
-- sensor do Arduino é do tipo 'DHT11/Capacitivo - Substrato'.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_leituras_fora_faixa AS
SELECT a.fkEmpresa AS idEmpresa, a.IdAmbienteCultivo AS idAmbiente, a.nome AS camara,
       lo.fase_atual AS fase, 'temperatura' AS variavel,
       l.Temperatura AS valorLido, p.valor_min AS valorMin, p.valor_max AS valorMax,
       IF(l.Temperatura < p.valor_min, 'abaixo', 'acima') AS situacao,
       l.id_leitura AS idLeitura, l.dtHora, DATE_FORMAT(l.dtHora, '%d/%m %H:%i') AS dataHora
FROM leitura l
JOIN sensor s          ON s.idSensor          = l.fkSensor
JOIN ambienteCultivo a ON a.IdAmbienteCultivo = s.fkAmbienteCultivo
JOIN lote lo           ON lo.fkAmbienteCultivo = a.IdAmbienteCultivo
                      AND l.dtHora >= lo.dt_inicio
                      AND (lo.dt_final IS NULL OR l.dtHora <= lo.dt_final)
JOIN Parametro p       ON p.fkEmpresa   = a.fkEmpresa
                      AND p.fase        = lo.fase_atual
                      AND p.faixa_ideal = 'temperatura'
WHERE l.Temperatura IS NOT NULL
  AND (l.Temperatura < p.valor_min OR l.Temperatura > p.valor_max)

UNION ALL

SELECT a.fkEmpresa, a.IdAmbienteCultivo, a.nome,
       lo.fase_atual, 'umidadeAr',
       l.umidadeAr, p.valor_min, p.valor_max,
       IF(l.umidadeAr < p.valor_min, 'abaixo', 'acima'),
       l.id_leitura, l.dtHora, DATE_FORMAT(l.dtHora, '%d/%m %H:%i')
FROM leitura l
JOIN sensor s          ON s.idSensor          = l.fkSensor
JOIN ambienteCultivo a ON a.IdAmbienteCultivo = s.fkAmbienteCultivo
JOIN lote lo           ON lo.fkAmbienteCultivo = a.IdAmbienteCultivo
                      AND l.dtHora >= lo.dt_inicio
                      AND (lo.dt_final IS NULL OR l.dtHora <= lo.dt_final)
JOIN Parametro p       ON p.fkEmpresa   = a.fkEmpresa
                      AND p.fase        = lo.fase_atual
                      AND p.faixa_ideal = 'umidadeAr'
WHERE l.umidadeAr IS NOT NULL
  AND (l.umidadeAr < p.valor_min OR l.umidadeAr > p.valor_max)

UNION ALL

SELECT a.fkEmpresa, a.IdAmbienteCultivo, a.nome,
       lo.fase_atual, 'umidadeSolo',
       l.umidadeSolo, p.valor_min, p.valor_max,
       IF(l.umidadeSolo < p.valor_min, 'abaixo', 'acima'),
       l.id_leitura, l.dtHora, DATE_FORMAT(l.dtHora, '%d/%m %H:%i')
FROM leitura l
JOIN sensor s          ON s.idSensor          = l.fkSensor
JOIN ambienteCultivo a ON a.IdAmbienteCultivo = s.fkAmbienteCultivo
JOIN lote lo           ON lo.fkAmbienteCultivo = a.IdAmbienteCultivo
                      AND l.dtHora >= lo.dt_inicio
                      AND (lo.dt_final IS NULL OR l.dtHora <= lo.dt_final)
JOIN Parametro p       ON p.fkEmpresa   = a.fkEmpresa
                      AND p.fase        = lo.fase_atual
                      AND p.faixa_ideal = 'umidadeSolo'
WHERE l.umidadeSolo IS NOT NULL
  AND (l.umidadeSolo < p.valor_min OR l.umidadeSolo > p.valor_max);


-- ---------------------------------------------------------------------
-- 5) CÂMARAS DA EMPRESA (tabela de câmaras, faixas ideais e KPI de sensores)
-- Uma linha por câmara: fase do lote em andamento, faixa ideal de cada
-- variável (tabela Parametro), sensores ativos e a data da última leitura.
-- LEFT JOIN para a câmara aparecer mesmo sem lote, sem faixa ou sem sensor.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_camaras_dashboard AS
SELECT a.fkEmpresa          AS idEmpresa,
       a.IdAmbienteCultivo  AS idAmbiente,
       a.nome               AS camara,
       lo.fase_atual        AS fase,
       pt.valor_min         AS temperaturaMin,
       pt.valor_max         AS temperaturaMax,
       pa.valor_min         AS umidadeArMin,
       pa.valor_max         AS umidadeArMax,
       ps.valor_min         AS umidadeSoloMin,
       ps.valor_max         AS umidadeSoloMax,
       (SELECT COUNT(*) FROM sensor s
         WHERE s.fkAmbienteCultivo = a.IdAmbienteCultivo AND s.statuss = 'Ativo') AS sensoresAtivos,
       (SELECT COUNT(*) FROM sensor s
         WHERE s.fkAmbienteCultivo = a.IdAmbienteCultivo)                         AS sensoresTotal,
       (SELECT MAX(l.dtHora) FROM leitura l
          JOIN sensor s ON s.idSensor = l.fkSensor
         WHERE s.fkAmbienteCultivo = a.IdAmbienteCultivo)                         AS ultimaLeitura
FROM ambienteCultivo a
LEFT JOIN lote lo      ON lo.fkAmbienteCultivo = a.IdAmbienteCultivo
                      AND lo.dt_final IS NULL
LEFT JOIN Parametro pt ON pt.fkEmpresa = a.fkEmpresa AND pt.fase = lo.fase_atual AND pt.faixa_ideal = 'temperatura'
LEFT JOIN Parametro pa ON pa.fkEmpresa = a.fkEmpresa AND pa.fase = lo.fase_atual AND pa.faixa_ideal = 'umidadeAr'
LEFT JOIN Parametro ps ON ps.fkEmpresa = a.fkEmpresa AND ps.fase = lo.fase_atual AND ps.faixa_ideal = 'umidadeSolo';


-- ---------------------------------------------------------------------
-- 6) RESUMO DOS ALERTAS DAS ÚLTIMAS 24 H (tela de Alertas)
-- Junta as leituras fora da faixa por câmara e variável, para a tela não
-- mostrar um alerta por leitura (o Arduino manda uma a cada 2 s).
-- menorValor = pior leitura abaixo do mínimo; maiorValor = pior acima do máximo.
-- Precisa ser criada DEPOIS da vw_leituras_fora_faixa.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_alertas_resumo AS
SELECT idEmpresa,
       idAmbiente,
       camara,
       variavel,
       COUNT(*)                                          AS qtdFora,
       MIN(CASE WHEN situacao = 'abaixo' THEN valorLido END) AS menorValor,
       MAX(CASE WHEN situacao = 'acima'  THEN valorLido END) AS maiorValor,
       MIN(dtHora)                                       AS primeiraFora,
       MAX(dtHora)                                       AS ultimaFora,
       DATE_FORMAT(MIN(dtHora), '%d/%m %H:%i')           AS primeiraForaFormatada,
       DATE_FORMAT(MAX(dtHora), '%d/%m %H:%i')           AS ultimaForaFormatada
FROM vw_leituras_fora_faixa
WHERE dtHora >= NOW() - INTERVAL 1 DAY
GROUP BY idEmpresa, idAmbiente, camara, variavel;


-- ---------------------------------------------------------------------
-- 7) STATUS DOS SENSORES (alerta de sensor sem leitura)
-- Uma linha por sensor, com a última leitura e há quantos minutos ela chegou.
-- LEFT JOIN para o sensor que nunca enviou leitura aparecer (ultimaLeitura NULL).
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_sensores_status AS
SELECT a.fkEmpresa                                   AS idEmpresa,
       a.IdAmbienteCultivo                           AS idAmbiente,
       a.nome                                        AS camara,
       s.idSensor,
       s.tipo                                        AS tipoSensor,
       s.statuss                                     AS statusSensor,
       MAX(l.dtHora)                                 AS ultimaLeitura,
       DATE_FORMAT(MAX(l.dtHora), '%d/%m %H:%i')     AS ultimaLeituraFormatada,
       TIMESTAMPDIFF(MINUTE, MAX(l.dtHora), NOW())   AS minutosSemLeitura
FROM sensor s
JOIN ambienteCultivo a ON a.IdAmbienteCultivo = s.fkAmbienteCultivo
LEFT JOIN leitura l    ON l.fkSensor = s.idSensor
GROUP BY a.fkEmpresa, a.IdAmbienteCultivo, a.nome, s.idSensor, s.tipo, s.statuss;


SELECT * FROM vw_alertas_resumo      WHERE idEmpresa = 1;
SELECT * FROM vw_sensores_status     WHERE idEmpresa = 1;
SELECT * FROM vw_camaras_dashboard   WHERE idEmpresa = 1;
SELECT * FROM vw_ultima_leitura      WHERE idEmpresa = 1;
SELECT * FROM vw_historico_leituras  WHERE idEmpresa = 1 AND idAmbiente = 1 ORDER BY dtHora DESC, idLeitura DESC LIMIT 24;
SELECT * FROM vw_resumo_diario       WHERE idEmpresa = 1 ORDER BY dia DESC;
SELECT * FROM vw_leituras_fora_faixa WHERE idEmpresa = 1 ORDER BY dtHora DESC;
