package com.guilhermejt.transportadora.integracao;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.sql.Connection;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Sobe o sistema inteiro numa porta livre, com um Postgres temporário, e conversa com ele por HTTP.
 * Antes de cada teste o banco temporário é esvaziado e recebe os cadastros básicos.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
abstract class IntegracaoBase {

    @Autowired protected TestRestTemplate http;
    @Autowired protected JdbcTemplate banco;

    protected int pago, pendente, itamar, outroMotorista, cliente, caminhao, outroCaminhao, empresa, municipio, origem, destino;

    @BeforeEach
    void prepararBanco() {
        // trava de segurança: só apaga dados se for mesmo o banco temporário
        String url = banco.execute((Connection c) -> c.getMetaData().getURL());
        String nome = banco.queryForObject("select current_database()", String.class);
        assertThat(url).as("teste apontando para o banco real!").doesNotContain(":5434");
        assertThat(nome).as("teste apontando para o banco real!").isEqualTo("test");

        banco.execute("truncate viagem, despesa_geral, abastecimento, fazenda, municipio, veiculo, empresa, pessoa, condicao restart identity cascade");

        pago = criarEObterId("/condicao", "{\"status\":\"PAGO\"}");
        pendente = criarEObterId("/condicao", "{\"status\":\"PENDENTE\"}");
        itamar = criarEObterId("/usuario", "{\"nome\":\"ITAMAR\"}");
        outroMotorista = criarEObterId("/usuario", "{\"nome\":\"JOÃO\"}");
        cliente = criarEObterId("/usuario", "{\"nome\":\"CLIENTE BOI GORDO\"}");
        caminhao = criarEObterId("/veiculo", "{\"modelo\":\"FH 400\",\"placa\":\"HSI-0965\"}");
        outroCaminhao = criarEObterId("/veiculo", "{\"modelo\":\"OUTRO\",\"placa\":\"ABC-1234\"}");
        empresa = criarEObterId("/empresa", "{\"cnpj\":\"11111111111111\",\"nomeEmpresa\":\"POSTO TESTE\"}");
        municipio = criarEObterId("/municipio", "{\"nome\":\"Anastácio\",\"estado\":\"MS\"}");
        origem = criarEObterId("/fazenda", fazendaJson("FAZENDA ORIGEM"));
        destino = criarEObterId("/fazenda", fazendaJson("FAZENDA DESTINO"));
    }

    protected String fazendaJson(String nome) {
        return "{\"nome_fazenda\":\"%s\",\"dono\":{\"id\":%d},\"municipio\":{\"id\":%d}}".formatted(nome, cliente, municipio);
    }

    // ---------- HTTP ----------
    protected ResponseEntity<JsonNode> chamar(HttpMethod metodo, String caminho, String json) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        return http.exchange(caminho, metodo, new HttpEntity<>(json, h), JsonNode.class);
    }

    protected ResponseEntity<JsonNode> post(String caminho, String json) { return chamar(HttpMethod.POST, caminho, json); }
    protected ResponseEntity<JsonNode> put(String caminho, String json) { return chamar(HttpMethod.PUT, caminho, json); }
    protected ResponseEntity<JsonNode> delete(String caminho) { return chamar(HttpMethod.DELETE, caminho, null); }
    protected ResponseEntity<JsonNode> get(String caminho) { return chamar(HttpMethod.GET, caminho, null); }

    /** Busca e já confere que deu 200. */
    protected JsonNode buscar(String caminho) {
        ResponseEntity<JsonNode> r = get(caminho);
        assertThat(r.getStatusCode()).as("GET %s", caminho).isEqualTo(HttpStatus.OK);
        return r.getBody();
    }

    /** Cadastra e devolve o id do registro criado (o maior da lista). */
    protected int criarEObterId(String caminho, String json) {
        assertThat(post(caminho, json).getStatusCode()).as("POST %s %s", caminho, json).isEqualTo(HttpStatus.OK);
        int maior = 0;
        for (JsonNode n : buscar(caminho)) maior = Math.max(maior, n.get("id").asInt());
        return maior;
    }

    protected int quantidade(String tabela) {
        Integer n = banco.queryForObject("select count(*) from " + tabela, Integer.class);
        return n == null ? 0 : n;
    }

    protected static BigDecimal dinheiro(JsonNode registro, String campo) {
        return new BigDecimal(registro.get(campo).asText());
    }
}
