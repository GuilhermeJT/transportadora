package com.guilhermejt.transportadora.model;


import jakarta.persistence.*;
import lombok.*;


@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@Builder
@Entity
@Table(name = "veiculo")
public class Veiculo {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private Integer id;

    @Column(name = "modelo")
    private String modelo;

    @Column(name = "placa", unique = true)
    private String placa;

    @Enumerated(EnumType.STRING)
    @Column(name = "tipo")
    private TipoVeiculo tipo;


}
